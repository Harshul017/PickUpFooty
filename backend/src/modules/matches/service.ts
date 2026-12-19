import { sql } from "kysely";
import { db } from "../../lib/db.js";
import { Errors } from "../../lib/errors.js";
import { isPgError, PG_EXCLUSION_VIOLATION } from "../../lib/pg.js";
import { toTsRange, validCreationWindow } from "../../lib/time.js";

export interface CreateMatchInput {
  hostId: string;
  pitchId: string;
  formatId?: string;
  playersPerSide: number;
  subsPerSide?: number;
  startsAt: Date;
  durationMin: number;
  joinMode: "OPEN" | "APPROVAL";
  minRating?: number;
  maxRating?: number;
}

export async function createMatch(input: CreateMatchInput) {
  if (!validCreationWindow(input.startsAt)) {
    throw Errors.badRequest(
      "Matches must start at least 2 hours and at most 14 days from now"
    );
  }

  const pitch = await db
    .selectFrom("pitches")
    .selectAll()
    .where("id", "=", input.pitchId)
    .executeTakeFirst();
  if (!pitch) throw Errors.notFound("Pitch");
  if (input.playersPerSide > pitch.max_players_per_side) {
    throw Errors.badRequest(
      `This pitch supports at most ${pitch.max_players_per_side} players per side`
    );
  }

  const endsAt = new Date(input.startsAt.getTime() + input.durationMin * 60_000);
  const during = toTsRange(input.startsAt, endsAt);
  const subsPerSide = input.subsPerSide ?? 0;
  const capacity = 2 * input.playersPerSide + 2 * subsPerSide;

  try {
    return await db.transaction().execute(async (trx) => {
      // The organizer's own spot is taken atomically in the same
      // transaction as creating the match, using the same conditional
      // pattern every join uses (see modules/matches/join.ts once built).
      const match = await trx
        .insertInto("matches")
        .values({
          host_id: input.hostId,
          pitch_id: input.pitchId,
          format_id: input.formatId ?? null,
          formation_id: null,
          players_per_side: input.playersPerSide,
          subs_per_side: subsPerSide,
          capacity,
          filled: 1,
          join_mode: input.joinMode,
          min_rating: input.minRating ?? null,
          max_rating: input.maxRating ?? null,
          status: "OPEN",
          // Cast to the range type; the EXCLUDE constraint on
          // (pitch_id, during) is what actually prevents the clash.
          during: sql<string>`${during}::tstzrange`,
        })
        .returning(["id", "capacity", "filled", "status", "during"])
        .executeTakeFirstOrThrow();

      // The organizer's spot (filled = 1 above) must be a real row, so that
      // `filled` always equals the number of JOINED players. The exclusion
      // constraint also stops a host from creating two overlapping matches.
      await trx
        .insertInto("match_players")
        .values({
          match_id: match.id,
          user_id: input.hostId,
          team: null,
          slot_code: null,
          status: "JOINED",
          during: sql<string>`${during}::tstzrange`,
          waitlist_position: null,
          offer_expires_at: null,
        })
        .execute();

      return match;
    });
  } catch (err) {
    // Two different exclusion constraints can fire here; the constraint
    // name tells us which rule was broken.
    if (isPgError(err) && err.code === PG_EXCLUSION_VIOLATION) {
      if (err.constraint === "match_players_no_overlap") throw Errors.playerOverlap();
      throw Errors.pitchClash();
    }
    throw err;
  }
}

export interface MatchListItem {
  id: string;
  status: string;
  joinMode: string;
  playersPerSide: number;
  capacity: number;
  filled: number;
  waitlistCount: number;
  minRating: number | null;
  maxRating: number | null;
  startsAt: Date;
  endsAt: Date;
  venue: { id: string; name: string; address: string | null };
  pitch: { id: string; name: string };
  format: { id: string; name: string } | null;
}

/**
 * The browse list. Joins the venue, pitch and format in one query: the card
 * cannot be drawn without them, and a request per match would be worse.
 *
 * `filled` already counts JOINED plus OFFERED players, so the only extra
 * count needed is the queue behind them.
 */
export interface MatchDetail extends MatchListItem {
  hostId: string;
  /** Null for a viewer who is not signed in or not involved in this match. */
  you: {
    status: "JOINED" | "OFFERED" | "WAITLISTED";
    waitlistPosition: number | null;
    offerExpiresAt: Date | null;
    team: string | null;
    slotCode: string | null;
    isHost: boolean;
  } | null;
}

/**
 * One match, with everything the detail screen needs: the same card fields as
 * the list, plus where the viewer stands in it. Anyone may read it; a signed-in
 * viewer gets the extra `you` block.
 */
export async function getMatchDetail(
  matchId: string,
  viewerId?: string,
): Promise<MatchDetail> {
  const row = await db
    .selectFrom("matches")
    .innerJoin("pitches", "pitches.id", "matches.pitch_id")
    .innerJoin("venues", "venues.id", "pitches.venue_id")
    .leftJoin("formats", "formats.id", "matches.format_id")
    .select([
      "matches.id as id",
      "matches.host_id as host_id",
      "matches.status as status",
      "matches.join_mode as join_mode",
      "matches.players_per_side as players_per_side",
      "matches.capacity as capacity",
      "matches.filled as filled",
      "matches.min_rating as min_rating",
      "matches.max_rating as max_rating",
      "venues.id as venue_id",
      "venues.name as venue_name",
      "venues.address as venue_address",
      "pitches.id as pitch_id",
      "pitches.name as pitch_name",
      "formats.id as format_id",
      "formats.name as format_name",
      sql<Date>`lower(matches.during)`.as("starts_at"),
      sql<Date>`upper(matches.during)`.as("ends_at"),
      sql<number>`(
        SELECT count(*)::int FROM match_players mp
        WHERE mp.match_id = matches.id AND mp.status = 'WAITLISTED'
      )`.as("waitlist_count"),
    ])
    .where("matches.id", "=", matchId)
    .executeTakeFirst();

  if (!row) throw Errors.notFound("Match");

  let you: MatchDetail["you"] = null;
  if (viewerId) {
    const seat = await db
      .selectFrom("match_players")
      .select(["status", "waitlist_position", "offer_expires_at", "team", "slot_code"])
      .where("match_id", "=", matchId)
      .where("user_id", "=", viewerId)
      .where("status", "in", ["JOINED", "OFFERED", "WAITLISTED"])
      .executeTakeFirst();

    if (seat) {
      you = {
        status: seat.status as "JOINED" | "OFFERED" | "WAITLISTED",
        waitlistPosition: seat.waitlist_position,
        offerExpiresAt: seat.offer_expires_at,
        team: seat.team,
        slotCode: seat.slot_code,
        isHost: row.host_id === viewerId,
      };
    } else if (row.host_id === viewerId) {
      // A host who somehow holds no seat still needs the host controls.
      you = {
        status: "JOINED",
        waitlistPosition: null,
        offerExpiresAt: null,
        team: null,
        slotCode: null,
        isHost: true,
      };
    }
  }

  return {
    id: row.id,
    hostId: row.host_id,
    status: row.status,
    joinMode: row.join_mode,
    playersPerSide: row.players_per_side,
    capacity: row.capacity,
    filled: row.filled,
    waitlistCount: row.waitlist_count,
    minRating: row.min_rating,
    maxRating: row.max_rating,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    venue: { id: row.venue_id, name: row.venue_name, address: row.venue_address },
    pitch: { id: row.pitch_id, name: row.pitch_name },
    format:
      row.format_id && row.format_name
        ? { id: row.format_id, name: row.format_name }
        : null,
    you,
  };
}

export async function listUpcomingMatches(params: {
  cursor?: string;
  limit?: number;
  format?: string;
}): Promise<MatchListItem[]> {
  let query = db
    .selectFrom("matches")
    .innerJoin("pitches", "pitches.id", "matches.pitch_id")
    .innerJoin("venues", "venues.id", "pitches.venue_id")
    .leftJoin("formats", "formats.id", "matches.format_id")
    .select([
      "matches.id as id",
      "matches.status as status",
      "matches.join_mode as join_mode",
      "matches.players_per_side as players_per_side",
      "matches.capacity as capacity",
      "matches.filled as filled",
      "matches.min_rating as min_rating",
      "matches.max_rating as max_rating",
      "venues.id as venue_id",
      "venues.name as venue_name",
      "venues.address as venue_address",
      "pitches.id as pitch_id",
      "pitches.name as pitch_name",
      "formats.id as format_id",
      "formats.name as format_name",
      sql<Date>`lower(matches.during)`.as("starts_at"),
      sql<Date>`upper(matches.during)`.as("ends_at"),
      // ::int because pg returns bigint as a string, which would reach the
      // client as "3" instead of 3.
      sql<number>`(
        SELECT count(*)::int FROM match_players mp
        WHERE mp.match_id = matches.id AND mp.status = 'WAITLISTED'
      )`.as("waitlist_count"),
    ])
    .where("matches.status", "=", "OPEN")
    .orderBy(sql`lower(matches.during)`, "asc")
    .limit(params.limit ?? 20);

  if (params.format) {
    query = query.where("matches.format_id", "=", params.format);
  }
  // Keyset pagination on the range's lower bound avoids the cost of large
  // OFFSETs; the cursor is the ISO start time of the last row on the
  // previous page.
  if (params.cursor) {
    query = query.where(sql<boolean>`lower(matches.during) > ${params.cursor}::timestamptz`);
  }

  const rows = await query.execute();

  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    joinMode: row.join_mode,
    playersPerSide: row.players_per_side,
    capacity: row.capacity,
    filled: row.filled,
    waitlistCount: row.waitlist_count,
    minRating: row.min_rating,
    maxRating: row.max_rating,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    venue: { id: row.venue_id, name: row.venue_name, address: row.venue_address },
    pitch: { id: row.pitch_id, name: row.pitch_name },
    format:
      row.format_id && row.format_name
        ? { id: row.format_id, name: row.format_name }
        : null,
  }));
}
