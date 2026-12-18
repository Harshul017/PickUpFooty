import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Kysely } from "kysely";
import type { DB } from "../../src/db/types.js";
import { startTestDatabase, type TestDatabase } from "../helpers/db.js";
import {
  closeDisputeWindow,
  createMatch,
  createUser,
  seatPlayer,
  setTeam,
} from "../helpers/fixtures.js";

type LeaderboardModule = typeof import("../../src/modules/leaderboard/service.js");
type ResultsModule = typeof import("../../src/modules/results/service.js");

const DAY = 24 * 60;

/**
 * The weekly table: who is ranked, who is left out, and how movement is
 * worked out from one week to the next.
 */
describe("leaderboard", () => {
  let testDb: TestDatabase;
  let db: Kysely<DB>;
  let leaderboard: LeaderboardModule;
  let results: ResultsModule;

  beforeAll(async () => {
    testDb = await startTestDatabase();
    ({ db } = await import("../../src/lib/db.js"));
    leaderboard = await import("../../src/modules/leaderboard/service.js");
    results = await import("../../src/modules/results/service.js");
  });

  afterAll(async () => {
    await db?.destroy();
    await testDb?.stop();
  });

  /**
   * Give a player a run of finished matches. Each one sits on its own day
   * so the player is never in two overlapping matches at once.
   */
  async function playMatches(userId: string, count: number, opts: { daysAgo?: number } = {}) {
    const firstDayAgo = opts.daysAgo ?? 1;
    for (let i = 0; i < count; i++) {
      const host = await createUser(db);
      const match = await createMatch(db, {
        hostId: host.id,
        joinMode: "OPEN",
        capacity: 10,
        startsInMin: -((firstDayAgo + i) * DAY),
        durationMin: 60,
      });
      await seatPlayer(db, match.id, userId);
      await db
        .updateTable("match_players")
        .set({ status: "PLAYED" })
        .where("match_id", "=", match.id)
        .execute();
    }
  }

  async function setRating(userId: string, rating: number) {
    await db
      .updateTable("player_ratings")
      .set({ rating })
      .where("user_id", "=", userId)
      .execute();
  }

  /** A date string that many days before today. */
  function daysAgoIso(days: number) {
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  }

  describe("who gets ranked", () => {
    it("orders active players by rating, best first", async () => {
      const strong = await createUser(db);
      const middling = await createUser(db);
      const weak = await createUser(db);
      for (const p of [strong, middling, weak]) await playMatches(p.id, 3);
      await setRating(strong.id, 1500);
      await setRating(middling.id, 1300);
      await setRating(weak.id, 1100);

      await leaderboard.snapshotWeeklyStandings();
      const table = await leaderboard.getStandings();

      const ids = table.map((row) => row.userId);
      expect(ids.indexOf(strong.id)).toBeLessThan(ids.indexOf(middling.id));
      expect(ids.indexOf(middling.id)).toBeLessThan(ids.indexOf(weak.id));
      expect(table.find((r) => r.userId === strong.id)?.rank).toBe(1);
    });

    it("leaves out anyone short of a recent run of matches", async () => {
      const regular = await createUser(db);
      const occasional = await createUser(db);
      await playMatches(regular.id, 3);
      await playMatches(occasional.id, 2);

      await leaderboard.snapshotWeeklyStandings();
      const ids = (await leaderboard.getStandings()).map((r) => r.userId);

      expect(ids).toContain(regular.id);
      expect(ids).not.toContain(occasional.id);
    });

    it("leaves out someone whose matches have all aged out of the window", async () => {
      const lapsed = await createUser(db);
      await playMatches(lapsed.id, 4, { daysAgo: 40 });

      await leaderboard.snapshotWeeklyStandings();
      const ids = (await leaderboard.getStandings()).map((r) => r.userId);

      expect(ids).not.toContain(lapsed.id);
    });

    it("gives players on the same rating the same rank", async () => {
      const first = await createUser(db);
      const second = await createUser(db);
      for (const p of [first, second]) await playMatches(p.id, 3);
      await setRating(first.id, 1400);
      await setRating(second.id, 1400);

      await leaderboard.snapshotWeeklyStandings();
      const table = await leaderboard.getStandings();

      const ranks = table.filter((r) => [first.id, second.id].includes(r.userId)).map((r) => r.rank);
      expect(ranks[0]).toBe(ranks[1]);
    });
  });

  describe("movement between weeks", () => {
    it("reports places gained since the previous week", async () => {
      const climber = await createUser(db);
      const faller = await createUser(db);
      for (const p of [climber, faller]) await playMatches(p.id, 3);

      // Last week the faller was on top.
      await setRating(climber.id, 1200);
      await setRating(faller.id, 1400);
      const lastWeek = daysAgoIso(7);
      await leaderboard.snapshotWeeklyStandings(lastWeek);
      const before = await leaderboard.getStandings({ weekStart: lastWeek });

      // This week they have swapped.
      await setRating(climber.id, 1500);
      await setRating(faller.id, 1300);
      await leaderboard.snapshotWeeklyStandings();
      const after = await leaderboard.getStandings();

      const rankIn = (table: Awaited<ReturnType<typeof leaderboard.getStandings>>, id: string) =>
        table.find((r) => r.userId === id)?.rank;
      const rowFor = (id: string) => after.find((r) => r.userId === id);

      // Asserted against the two stored tables rather than hard-coded
      // numbers: other tests in this file share the database and leave
      // their own players ranked, so how many places someone moves
      // depends on who else is on the table.
      for (const player of [climber, faller]) {
        const previousRank = rankIn(before, player.id)!;
        const currentRank = rankIn(after, player.id)!;
        expect(rowFor(player.id)?.rankChange).toBe(previousRank - currentRank);
      }

      // The climber overtook the faller, so one went up and one came down.
      expect(rowFor(climber.id)!.rankChange).toBeGreaterThan(0);
      expect(rowFor(faller.id)!.rankChange).toBeLessThan(0);
      expect(rankIn(after, climber.id)!).toBeLessThan(rankIn(after, faller.id)!);
    });

    it("treats a newcomer as having moved nowhere", async () => {
      const newcomer = await createUser(db);
      await playMatches(newcomer.id, 3);

      await leaderboard.snapshotWeeklyStandings();

      const row = (await leaderboard.getStandings()).find((r) => r.userId === newcomer.id);
      expect(row?.rankChange).toBe(0);
    });

    it("recomputes a week in place instead of duplicating it", async () => {
      const player = await createUser(db);
      await playMatches(player.id, 3);
      await setRating(player.id, 1250);
      await leaderboard.snapshotWeeklyStandings();

      await setRating(player.id, 1450);
      await leaderboard.snapshotWeeklyStandings();

      const rows = (await leaderboard.getStandings()).filter((r) => r.userId === player.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]?.rating).toBe(1450);
    });
  });

  describe("top scorers", () => {
    it("adds up goals from results that are final", async () => {
      const host = await createUser(db);
      const striker = await createUser(db);
      const keeper = await createUser(db);
      const match = await createMatch(db, {
        hostId: host.id,
        joinMode: "OPEN",
        capacity: 10,
        startsInMin: -2 * DAY,
        durationMin: 60,
      });
      for (const p of [striker, keeper]) await seatPlayer(db, match.id, p.id);
      await setTeam(db, match.id, host.id, "A", "GK");
      await setTeam(db, match.id, striker.id, "A", "FWD1");
      await setTeam(db, match.id, keeper.id, "B", "GK");
      await results.submitResult({
        matchId: match.id,
        hostId: host.id,
        scoreA: 3,
        scoreB: 0,
        players: [{ userId: striker.id, goals: 3, assists: 1 }],
      });
      await closeDisputeWindow(db, match.id);
      await results.finalizeResult(match.id);

      const scorers = await leaderboard.topScorers();

      expect(scorers[0]).toMatchObject({ userId: striker.id, goals: 3, assists: 1 });
      expect(scorers.map((s) => s.userId)).not.toContain(keeper.id);
    });

    it("ignores a result that is still open to dispute", async () => {
      const host = await createUser(db);
      const striker = await createUser(db);
      const match = await createMatch(db, {
        hostId: host.id,
        joinMode: "OPEN",
        capacity: 10,
        startsInMin: -2 * DAY,
        durationMin: 60,
      });
      await seatPlayer(db, match.id, striker.id);
      await setTeam(db, match.id, host.id, "A", "GK");
      await setTeam(db, match.id, striker.id, "B", "FWD1");
      await results.submitResult({
        matchId: match.id,
        hostId: host.id,
        scoreA: 0,
        scoreB: 2,
        players: [{ userId: striker.id, goals: 2 }],
      });

      const scorers = await leaderboard.topScorers();
      expect(scorers.map((s) => s.userId)).not.toContain(striker.id);
    });
  });
});
