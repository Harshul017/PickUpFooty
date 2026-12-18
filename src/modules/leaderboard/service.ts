import { sql } from "kysely";
import { db } from "../../lib/db.js";

export const LEADERBOARD_RULES = {
  /** Matches needed in the window before a player is ranked at all. */
  MIN_MATCHES: 3,
  ACTIVITY_WINDOW_DAYS: 30,
  /** Weeks run Monday to Sunday, in the time zone the players live in. */
  TIME_ZONE: "Asia/Kolkata",
};

export interface StandingRow {
  userId: string;
  name: string;
  rating: number;
  rank: number;
  rankChange: number;
}

/** The Monday that starts the week containing `at`, in local time. */
function weekStartSql(at?: string) {
  const instant = at
    ? sql<Date>`${at}::timestamptz`
    : sql<Date>`now()`;
  return sql<string>`date_trunc('week', ${instant} AT TIME ZONE ${sql.lit(
    LEADERBOARD_RULES.TIME_ZONE
  )})::date`;
}

/**
 * Freeze this week's table.
 *
 * Ranking is a window function over the ratings as they stand, and the
 * movement column is a self-join onto last week's snapshot — so "up 3
 * places" is a fact about two stored tables rather than something
 * recomputed differently every time somebody asks.
 *
 * Only players with a recent run of matches are ranked. Without that, a
 * player who had one good game a year ago and stopped would sit near the
 * top for ever, which is the fastest way to make a leaderboard worthless.
 *
 * Re-running it for the same week recomputes rather than duplicating, so
 * a retried job or a manual rebuild is safe.
 */
export async function snapshotWeeklyStandings(weekStart?: string): Promise<number> {
  const week = weekStartSql(weekStart);

  const result = await sql<{ user_id: string }>`
    WITH week AS (SELECT ${week} AS starts_on),
    active AS (
      SELECT mp.user_id
      FROM match_players mp
      JOIN matches m ON m.id = mp.match_id
      WHERE mp.status = 'PLAYED'
        AND lower(m.during) > now() - make_interval(days => ${LEADERBOARD_RULES.ACTIVITY_WINDOW_DAYS})
      GROUP BY mp.user_id
      HAVING count(*) >= ${LEADERBOARD_RULES.MIN_MATCHES}
    ),
    ranked AS (
      SELECT
        pr.user_id,
        pr.rating,
        RANK() OVER (ORDER BY pr.rating DESC) AS rank
      FROM player_ratings pr
      JOIN active a ON a.user_id = pr.user_id
    )
    INSERT INTO weekly_standings (week_start, user_id, rating, rank, rank_change)
    SELECT
      week.starts_on,
      ranked.user_id,
      ranked.rating,
      ranked.rank,
      -- A smaller rank number is a better position, so last week minus
      -- this week reads as "places gained". A newcomer moved nowhere.
      COALESCE(previous.rank - ranked.rank, 0)
    FROM ranked
    CROSS JOIN week
    LEFT JOIN weekly_standings previous
      ON previous.user_id = ranked.user_id
     AND previous.week_start = week.starts_on - 7
    ON CONFLICT (week_start, user_id) DO UPDATE
      SET rating = EXCLUDED.rating,
          rank = EXCLUDED.rank,
          rank_change = EXCLUDED.rank_change
    RETURNING user_id
  `.execute(db);

  return result.rows.length;
}

/**
 * A stored week's table. Defaults to the current week, which is empty
 * until the Monday job has run — so callers wanting a live view should
 * ask for the previous week or use the cached ranks instead.
 */
export async function getStandings(opts: { weekStart?: string; limit?: number } = {}) {
  const week = weekStartSql(opts.weekStart);

  const rows = await db
    .selectFrom("weekly_standings")
    .innerJoin("users", "users.id", "weekly_standings.user_id")
    .select([
      "weekly_standings.user_id as userId",
      "users.name as name",
      "weekly_standings.rating as rating",
      "weekly_standings.rank as rank",
      "weekly_standings.rank_change as rankChange",
    ])
    .where("weekly_standings.week_start", "=", week)
    .orderBy("weekly_standings.rank")
    .orderBy("users.name")
    .limit(opts.limit ?? 50)
    .execute();

  return rows as StandingRow[];
}

/**
 * Who has scored the most lately.
 *
 * Read straight from finalised results rather than kept as a running
 * total on the player, so an overturned result corrects the list for
 * free instead of leaving a count nobody can explain.
 */
export async function topScorers(opts: { days?: number; limit?: number } = {}) {
  const days = opts.days ?? LEADERBOARD_RULES.ACTIVITY_WINDOW_DAYS;

  const rows = await db
    .selectFrom("player_match_stats")
    .innerJoin("users", "users.id", "player_match_stats.user_id")
    .innerJoin("match_results", "match_results.match_id", "player_match_stats.match_id")
    .innerJoin("matches", "matches.id", "player_match_stats.match_id")
    .select([
      "player_match_stats.user_id as userId",
      "users.name as name",
      sql<string>`sum(player_match_stats.goals)`.as("goals"),
      sql<string>`sum(player_match_stats.assists)`.as("assists"),
      sql<string>`count(*)`.as("matches"),
    ])
    .where("match_results.status", "=", "FINALIZED")
    .where(sql<boolean>`lower(matches.during) > now() - make_interval(days => ${days})`)
    .groupBy(["player_match_stats.user_id", "users.name"])
    .having(sql<boolean>`sum(player_match_stats.goals) > 0`)
    .orderBy(sql`sum(player_match_stats.goals)`, "desc")
    .orderBy("users.name")
    .limit(opts.limit ?? 20)
    .execute();

  return rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    goals: Number(r.goals),
    assists: Number(r.assists),
    matches: Number(r.matches),
  }));
}
