import { randomUUID } from "crypto";
import { sql, type Kysely } from "kysely";
import type { DB } from "../../src/db/types.js";
import { toTsRange } from "../../src/lib/time.js";

const MIN = 60_000;

export async function createUser(
  db: Kysely<DB>,
  opts: { rating?: number; role?: "PLAYER" | "ADMIN" } = {}
) {
  const user = await db
    .insertInto("users")
    .values({
      name: `Player ${randomUUID().slice(0, 8)}`,
      email: `${randomUUID()}@test.local`,
      phone: null,
      password_hash: "not-a-real-hash",
      role: opts.role ?? "PLAYER",
      area: null,
      preferred_position: null,
      preferred_foot: null,
    })
    .returning(["id", "name"])
    .executeTakeFirstOrThrow();

  await db
    .insertInto("player_ratings")
    .values({ user_id: user.id, rating: opts.rating ?? 1150 })
    .execute();

  return user;
}

/**
 * Insert a match the way createMatch does (host JOINED, filled = 1), but
 * with any start time, so tests can sit right at the timeline cutoffs.
 * Each match gets its own pitch, so tests never clash on pitches.
 */
export async function createMatch(
  db: Kysely<DB>,
  opts: {
    hostId: string;
    startsInMin?: number;
    startsAt?: Date;
    durationMin?: number;
    capacity?: number;
    joinMode?: "OPEN" | "APPROVAL";
    minRating?: number;
    maxRating?: number;
  }
) {
  const venue = await db
    .insertInto("venues")
    .values({ name: "Test venue", address: null, lat: null, lng: null, status: "ACTIVE" })
    .returning("id")
    .executeTakeFirstOrThrow();
  const pitch = await db
    .insertInto("pitches")
    .values({ venue_id: venue.id, name: "Pitch 1", max_players_per_side: 11, surface: "TURF" })
    .returning("id")
    .executeTakeFirstOrThrow();

  const startsAt = opts.startsAt ?? new Date(Date.now() + (opts.startsInMin ?? 180) * MIN);
  const endsAt = new Date(startsAt.getTime() + (opts.durationMin ?? 60) * MIN);
  const during = toTsRange(startsAt, endsAt);
  const capacity = opts.capacity ?? 10;

  const match = await db
    .insertInto("matches")
    .values({
      host_id: opts.hostId,
      pitch_id: pitch.id,
      format_id: null,
      formation_id: null,
      players_per_side: Math.floor(capacity / 2),
      capacity,
      filled: 1,
      join_mode: opts.joinMode ?? "APPROVAL",
      min_rating: opts.minRating ?? null,
      max_rating: opts.maxRating ?? null,
      status: "OPEN",
      during: sql<string>`${during}::tstzrange`,
    })
    .returning("id")
    .executeTakeFirstOrThrow();

  await db
    .insertInto("match_players")
    .values({
      match_id: match.id,
      user_id: opts.hostId,
      team: null,
      slot_code: null,
      status: "JOINED",
      during: sql<string>`${during}::tstzrange`,
      waitlist_position: null,
      offer_expires_at: null,
    })
    .execute();

  return { id: match.id, startsAt, endsAt };
}

/** Add JOINED filler players until only `spotsLeft` spots remain. */
export async function fillMatch(db: Kysely<DB>, matchId: string, spotsLeft: number) {
  const match = await db
    .selectFrom("matches")
    .select(["capacity", "filled"])
    .where("id", "=", matchId)
    .executeTakeFirstOrThrow();

  const toAdd = match.capacity - match.filled - spotsLeft;
  for (let i = 0; i < toAdd; i++) {
    const filler = await createUser(db);
    await db
      .insertInto("match_players")
      .values({
        match_id: matchId,
        user_id: filler.id,
        team: null,
        slot_code: null,
        status: "JOINED",
        during: sql<string>`(SELECT during FROM matches WHERE id = ${matchId})`,
        waitlist_position: null,
        offer_expires_at: null,
      })
      .execute();
  }
  await db
    .updateTable("matches")
    .set({ filled: (eb) => eb("filled", "+", toAdd) })
    .where("id", "=", matchId)
    .execute();
}

export async function getRequest(db: Kysely<DB>, requestId: string) {
  return db
    .selectFrom("join_requests")
    .selectAll()
    .where("id", "=", requestId)
    .executeTakeFirstOrThrow();
}

export async function getMatchState(db: Kysely<DB>, matchId: string) {
  const match = await db
    .selectFrom("matches")
    .select(["filled", "capacity"])
    .where("id", "=", matchId)
    .executeTakeFirstOrThrow();
  const players = await db
    .selectFrom("match_players")
    .select(["user_id", "status", "waitlist_position"])
    .where("match_id", "=", matchId)
    .execute();
  const joinedCount = players.filter((p) => p.status === "JOINED").length;
  const offeredCount = players.filter((p) => p.status === "OFFERED").length;
  const waitlistedCount = players.filter((p) => p.status === "WAITLISTED").length;
  // The invariant the whole seat/offer system rests on: a spot held under
  // an offer is still a spot taken.
  return {
    ...match,
    players,
    joinedCount,
    offeredCount,
    waitlistedCount,
    heldCount: joinedCount + offeredCount,
  };
}

/** Push a request's expiry into the past, as if its 45 minutes ran out. */
export async function expireNow(db: Kysely<DB>, requestId: string) {
  await db
    .updateTable("join_requests")
    .set({ expires_at: sql<Date>`now() - interval '1 second'` })
    .where("id", "=", requestId)
    .execute();
}

/**
 * Free a spot the blunt way, with no penalty and no waitlist promotion.
 * Used to arrange state for other tests; the real leave flow is covered in
 * leaving.test.ts.
 */
export async function leaveMatch(db: Kysely<DB>, matchId: string, userId: string) {
  await db.transaction().execute(async (trx) => {
    const left = await trx
      .updateTable("match_players")
      .set({ status: "CANCELLED", waitlist_position: null })
      .where("match_id", "=", matchId)
      .where("user_id", "=", userId)
      .returning("during")
      .executeTakeFirstOrThrow();
    // Only JOINED rows carry `during`.
    if (left.during !== null) {
      await trx
        .updateTable("matches")
        .set({ filled: (eb) => eb("filled", "-", 1) })
        .where("id", "=", matchId)
        .execute();
    }
  });
}

/** Seat a player directly, bypassing the join cutoff. */
export async function seatPlayer(db: Kysely<DB>, matchId: string, userId: string) {
  await db
    .insertInto("match_players")
    .values({
      match_id: matchId,
      user_id: userId,
      team: null,
      slot_code: null,
      status: "JOINED",
      during: sql<string>`(SELECT during FROM matches WHERE id = ${matchId})`,
      waitlist_position: null,
      offer_expires_at: null,
    })
    .execute();
  await db
    .updateTable("matches")
    .set({ filled: (eb) => eb("filled", "+", 1) })
    .where("id", "=", matchId)
    .execute();
}

/** Put a player on the waitlist at the next free position. */
export async function waitlistPlayer(db: Kysely<DB>, matchId: string, userId: string) {
  const { last } = await db
    .selectFrom("match_players")
    .select((eb) => eb.fn.max("waitlist_position").as("last"))
    .where("match_id", "=", matchId)
    .where("status", "=", "WAITLISTED")
    .executeTakeFirstOrThrow();

  await db
    .insertInto("match_players")
    .values({
      match_id: matchId,
      user_id: userId,
      team: null,
      slot_code: null,
      status: "WAITLISTED",
      during: null,
      waitlist_position: (last ?? 0) + 1,
      offer_expires_at: null,
    })
    .execute();
}

/** Count a player's unexpired demerit points. */
export async function activeDemeritPoints(db: Kysely<DB>, userId: string): Promise<number> {
  const row = await db
    .selectFrom("demerits")
    .select(sql<string>`coalesce(sum(points), 0)`.as("points"))
    .where("user_id", "=", userId)
    .where("expires_at", ">", sql<Date>`now()`)
    .executeTakeFirstOrThrow();
  return Number(row.points);
}

/** Push a waitlist offer's deadline into the past, as if it lapsed. */
export async function expireOfferNow(db: Kysely<DB>, matchId: string, userId: string) {
  await db
    .updateTable("match_players")
    .set({ offer_expires_at: sql<Date>`now() - interval '1 second'` })
    .where("match_id", "=", matchId)
    .where("user_id", "=", userId)
    .where("status", "=", "OFFERED")
    .execute();
}

/** Put a seated player on a side, without going through the lineup rules. */
export async function setTeam(
  db: Kysely<DB>,
  matchId: string,
  userId: string,
  team: "A" | "B",
  slotCode: string
) {
  await db
    .updateTable("match_players")
    .set({ team, slot_code: slotCode })
    .where("match_id", "=", matchId)
    .where("user_id", "=", userId)
    .execute();
}

/** Everything recorded about how a match went. */
export async function getStats(db: Kysely<DB>, matchId: string) {
  return db
    .selectFrom("player_match_stats")
    .select(["user_id", "goals", "assists", "clean_sheet"])
    .where("match_id", "=", matchId)
    .execute();
}

/** Push a result's dispute window into the past, as if 24 hours passed. */
export async function closeDisputeWindow(db: Kysely<DB>, matchId: string) {
  await db
    .updateTable("match_results")
    .set({ dispute_deadline: sql<Date>`now() - interval '1 second'` })
    .where("match_id", "=", matchId)
    .execute();
}

/** How many conduct events of a kind a player has on record. */
export async function countConduct(db: Kysely<DB>, userId: string, type: string) {
  const row = await db
    .selectFrom("conduct_events")
    .select((eb) => eb.fn.countAll<string>().as("count"))
    .where("user_id", "=", userId)
    .where("type", "=", type as "LATE_CANCEL" | "NO_SHOW")
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

/** A player's current rating row. */
export async function getRating(db: Kysely<DB>, userId: string) {
  return db
    .selectFrom("player_ratings")
    .select(["rating", "matches_played", "is_provisional"])
    .where("user_id", "=", userId)
    .executeTakeFirstOrThrow();
}

/** Every rating change recorded for a player, oldest first. */
export async function getRatingHistory(db: Kysely<DB>, userId: string) {
  return db
    .selectFrom("rating_history")
    .select(["match_id", "old_rating", "new_rating", "breakdown"])
    .where("user_id", "=", userId)
    .orderBy("created_at")
    .execute();
}
