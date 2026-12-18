import { sql, type Kysely } from "kysely";
import type { DB } from "../../db/types.js";
import { db } from "../../lib/db.js";
import { Errors } from "../../lib/errors.js";
import { RATING_RULES, rateMatch, type PeerFeedback } from "./engine.js";

export interface AppliedRating {
  userId: string;
  oldRating: number;
  newRating: number;
  delta: number;
}

/**
 * Apply the result of a match to everyone's rating, once.
 *
 * The guard is `ratings_applied_at IS NULL` on a result that is already
 * FINALIZED, so this can be called from the finalisation job, from an
 * admin dismissing a dispute, or twice by accident, and still only ever
 * move a rating once.
 *
 * Only players who were on a side are rated. Without a team there is no
 * "did they beat the odds" to measure, so a match whose lineup was never
 * filled in simply doesn't move anybody.
 */
export async function applyRatings(
  trx: Kysely<DB>,
  matchId: string
): Promise<AppliedRating[]> {
  const claimed = await trx
    .updateTable("match_results")
    .set({ ratings_applied_at: sql<Date>`now()` })
    .where("match_id", "=", matchId)
    .where("status", "=", "FINALIZED")
    .where("ratings_applied_at", "is", null)
    .returning(["score_a", "score_b"])
    .executeTakeFirst();

  if (!claimed) return [];

  const players = await trx
    .selectFrom("match_players")
    .innerJoin("player_ratings", "player_ratings.user_id", "match_players.user_id")
    .leftJoin("player_match_stats", (join) =>
      join
        .onRef("player_match_stats.user_id", "=", "match_players.user_id")
        .onRef("player_match_stats.match_id", "=", "match_players.match_id")
    )
    .select([
      "match_players.user_id as userId",
      "match_players.team as team",
      "player_ratings.rating as rating",
      "player_ratings.matches_played as matchesPlayed",
      "player_match_stats.goals as goals",
      "player_match_stats.assists as assists",
      "player_match_stats.clean_sheet as cleanSheet",
    ])
    .where("match_players.match_id", "=", matchId)
    .where("match_players.status", "=", "PLAYED")
    .where("match_players.team", "is not", null)
    .execute();

  if (players.length === 0) return [];

  // Everyone is rated against the same snapshot of pre-match ratings.
  // Averaging as we go would make the outcome depend on the order rows
  // came back in, which is no way to run a rating system.
  const averageOf = (team: string) => {
    const side = players.filter((p) => p.team === team);
    if (side.length === 0) return null;
    return side.reduce((sum, p) => sum + p.rating, 0) / side.length;
  };
  const averages: Record<string, number | null> = { A: averageOf("A"), B: averageOf("B") };
  if (averages.A === null || averages.B === null) return [];

  const applied: AppliedRating[] = [];

  for (const player of players) {
    const team = player.team as "A" | "B";
    const teamAverage = averages[team]!;
    const opponentAverage = averages[team === "A" ? "B" : "A"]!;
    const teamScore = team === "A" ? claimed.score_a : claimed.score_b;
    const opponentScore = team === "A" ? claimed.score_b : claimed.score_a;

    const change = rateMatch({
      rating: player.rating,
      matchesPlayed: player.matchesPlayed,
      teamAverage,
      opponentAverage,
      teamScore,
      opponentScore,
      goals: player.goals ?? 0,
      assists: player.assists ?? 0,
      cleanSheet: player.cleanSheet ?? false,
      peer: await peerFeedback(trx, matchId, player.userId),
    });

    await trx
      .insertInto("rating_history")
      .values({
        user_id: player.userId,
        match_id: matchId,
        old_rating: player.rating,
        new_rating: change.newRating,
        breakdown: JSON.stringify(change.breakdown),
      })
      .execute();

    const matchesPlayed = player.matchesPlayed + 1;
    await trx
      .updateTable("player_ratings")
      .set({
        rating: change.newRating,
        matches_played: matchesPlayed,
        is_provisional: matchesPlayed < RATING_RULES.PROVISIONAL_MATCHES,
        updated_at: sql<Date>`now()`,
      })
      .where("user_id", "=", player.userId)
      .execute();

    applied.push({
      userId: player.userId,
      oldRating: player.rating,
      newRating: change.newRating,
      delta: change.delta,
    });
  }

  return applied;
}

/** Teammates' scores, trimmed of their extremes, for one player. */
async function peerFeedback(
  trx: Kysely<DB>,
  matchId: string,
  userId: string
): Promise<PeerFeedback | null> {
  const rows = await trx
    .selectFrom("peer_ratings")
    .select("score")
    .where("match_id", "=", matchId)
    .where("ratee_id", "=", userId)
    .orderBy("score")
    .execute();

  if (rows.length === 0) return null;
  const scores = rows.map((r) => r.score);
  const trimmed = scores.length >= 3 ? scores.slice(1, -1) : scores;
  return {
    average: trimmed.reduce((sum, s) => sum + s, 0) / trimmed.length,
    count: scores.length,
  };
}

/** Every rating change a player has had, newest first, with its reasoning. */
export async function ratingHistory(userId: string, limit = 50) {
  const current = await db
    .selectFrom("player_ratings")
    .select(["rating", "matches_played", "is_provisional"])
    .where("user_id", "=", userId)
    .executeTakeFirst();
  if (!current) throw Errors.notFound("Player");

  const changes = await db
    .selectFrom("rating_history")
    .select(["match_id", "old_rating", "new_rating", "breakdown", "created_at"])
    .where("user_id", "=", userId)
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();

  return { current, changes };
}
