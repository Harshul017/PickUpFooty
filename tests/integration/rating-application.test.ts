import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Kysely } from "kysely";
import type { DB } from "../../src/db/types.js";
import { startTestDatabase, type TestDatabase } from "../helpers/db.js";
import {
  closeDisputeWindow,
  createMatch,
  createUser,
  getRating,
  getRatingHistory,
  seatPlayer,
  setTeam,
} from "../helpers/fixtures.js";

type ResultsModule = typeof import("../../src/modules/results/service.js");
type DisputesModule = typeof import("../../src/modules/results/disputes.js");
type RatingsModule = typeof import("../../src/modules/results/ratings.js");

/**
 * Ratings moving on real matches: once, from a single snapshot, and never
 * before the result is beyond argument.
 */
describe("applying ratings", () => {
  let testDb: TestDatabase;
  let db: Kysely<DB>;
  let results: ResultsModule;
  let disputes: DisputesModule;
  let peerRatings: RatingsModule;

  beforeAll(async () => {
    testDb = await startTestDatabase();
    ({ db } = await import("../../src/lib/db.js"));
    results = await import("../../src/modules/results/service.js");
    disputes = await import("../../src/modules/results/disputes.js");
    peerRatings = await import("../../src/modules/results/ratings.js");
  });

  afterAll(async () => {
    await db?.destroy();
    await testDb?.stop();
  });

  /**
   * Two against two, A beat B 2-0, result submitted but not yet final.
   * `winner` scored both; everyone starts on the same rating unless told
   * otherwise, so the match is a coin flip on paper.
   */
  async function playedMatch(opts: { ratings?: Partial<Record<"a1" | "a2" | "b1" | "b2", number>> } = {}) {
    const r = opts.ratings ?? {};
    const a1 = await createUser(db, { rating: r.a1 ?? 1200 });
    const a2 = await createUser(db, { rating: r.a2 ?? 1200 });
    const b1 = await createUser(db, { rating: r.b1 ?? 1200 });
    const b2 = await createUser(db, { rating: r.b2 ?? 1200 });

    const match = await createMatch(db, {
      hostId: a1.id,
      joinMode: "OPEN",
      capacity: 10,
      startsInMin: -120,
      durationMin: 60,
    });
    for (const p of [a2, b1, b2]) await seatPlayer(db, match.id, p.id);
    await setTeam(db, match.id, a1.id, "A", "GK");
    await setTeam(db, match.id, a2.id, "A", "FWD1");
    await setTeam(db, match.id, b1.id, "B", "GK");
    await setTeam(db, match.id, b2.id, "B", "FWD1");

    await results.submitResult({
      matchId: match.id,
      hostId: a1.id,
      scoreA: 2,
      scoreB: 0,
      players: [{ userId: a2.id, goals: 2 }],
    });

    return { match, a1, a2, b1, b2 };
  }

  describe("when they move", () => {
    it("leaves ratings alone while the result can still be disputed", async () => {
      const { match, a2 } = await playedMatch();

      expect(await results.finalizeResult(match.id)).toBeNull();
      expect((await getRating(db, a2.id)).rating).toBe(1200);
      expect(await getRatingHistory(db, a2.id)).toHaveLength(0);
    });

    it("raises the winners and lowers the losers once it is final", async () => {
      const { match, a1, a2, b1, b2 } = await playedMatch();
      await closeDisputeWindow(db, match.id);

      const finalized = await results.finalizeResult(match.id);

      expect(finalized?.rated).toBe(4);
      expect((await getRating(db, a1.id)).rating).toBeGreaterThan(1200);
      expect((await getRating(db, a2.id)).rating).toBeGreaterThan(1200);
      expect((await getRating(db, b1.id)).rating).toBeLessThan(1200);
      expect((await getRating(db, b2.id)).rating).toBeLessThan(1200);
    });

    it("pays the scorer more than their teammate who did nothing", async () => {
      const { match, a1, a2 } = await playedMatch();
      await closeDisputeWindow(db, match.id);
      await results.finalizeResult(match.id);

      const scorer = await getRating(db, a2.id);
      const keeper = await getRating(db, a1.id);
      expect(scorer.rating).toBeGreaterThan(keeper.rating);
    });

    it("moves ratings when an admin dismisses a dispute, without waiting for the job", async () => {
      const { match, a2, b1 } = await playedMatch();
      const admin = await createUser(db, { role: "ADMIN" });
      await disputes.raiseDispute(match.id, b1.id, "Score is wrong");

      const outcome = await disputes.resolveDispute({
        matchId: match.id,
        adminId: admin.id,
        outcome: "DISMISSED",
      });

      expect(outcome.rated).toBe(4);
      expect((await getRating(db, a2.id)).rating).toBeGreaterThan(1200);
    });

    it("moves nothing when a dispute is upheld and the result is thrown away", async () => {
      const { match, a2, b1 } = await playedMatch();
      const admin = await createUser(db, { role: "ADMIN" });
      await disputes.raiseDispute(match.id, b1.id, "I was not even there");

      await disputes.resolveDispute({
        matchId: match.id,
        adminId: admin.id,
        outcome: "UPHELD",
      });

      expect((await getRating(db, a2.id)).rating).toBe(1200);
      expect(await getRatingHistory(db, a2.id)).toHaveLength(0);
    });
  });

  describe("moving them exactly once", () => {
    it("does nothing on a second run, so a duplicate job cannot double-count", async () => {
      const { match, a2 } = await playedMatch();
      await closeDisputeWindow(db, match.id);

      await results.finalizeResult(match.id);
      const afterFirst = await getRating(db, a2.id);
      const second = await results.finalizeResult(match.id);

      expect(second).toBeNull();
      expect((await getRating(db, a2.id)).rating).toBe(afterFirst.rating);
      expect(await getRatingHistory(db, a2.id)).toHaveLength(1);
    });
  });

  describe("the snapshot it rates against", () => {
    it("judges everyone against the ratings as they were before kickoff", async () => {
      // B are much stronger on paper, so A beating them is an upset and
      // should pay more than beating an even side would.
      const even = await playedMatch();
      await closeDisputeWindow(db, even.match.id);
      await results.finalizeResult(even.match.id);
      const evenGain = (await getRating(db, even.a1.id)).rating - 1200;

      const upset = await playedMatch({ ratings: { b1: 1500, b2: 1500 } });
      await closeDisputeWindow(db, upset.match.id);
      await results.finalizeResult(upset.match.id);
      const upsetGain = (await getRating(db, upset.a1.id)).rating - 1200;

      expect(upsetGain).toBeGreaterThan(evenGain);
    });
  });

  describe("what it writes down", () => {
    it("records the before, the after and the reasoning", async () => {
      const { match, a2 } = await playedMatch();
      await closeDisputeWindow(db, match.id);
      await results.finalizeResult(match.id);

      const [entry] = await getRatingHistory(db, a2.id);
      expect(entry?.old_rating).toBe(1200);
      expect(entry?.new_rating).toBe((await getRating(db, a2.id)).rating);
      expect(entry?.match_id).toBe(match.id);
      expect(entry?.breakdown).toMatchObject({
        actual: 1, // they won
        // Two goals at 2 each, plus 1 for A's clean sheet, is 5 — which
        // is exactly the cap, so the bonus stops there.
        individual: 5,
        kFactor: 40, // still provisional
      });
    });

    it("counts the match and keeps the player provisional until ten of them", async () => {
      const { match, a1 } = await playedMatch();
      await closeDisputeWindow(db, match.id);
      await results.finalizeResult(match.id);

      const rating = await getRating(db, a1.id);
      expect(rating.matches_played).toBe(1);
      expect(rating.is_provisional).toBe(true);
    });
  });

  describe("peer opinion", () => {
    it("lifts a player their teammates rated highly", async () => {
      const plain = await playedMatch();
      await closeDisputeWindow(db, plain.match.id);
      await results.finalizeResult(plain.match.id);
      const withoutPeers = (await getRating(db, plain.a1.id)).rating;

      const praised = await playedMatch();
      for (const rater of [praised.a2, praised.b1, praised.b2]) {
        await peerRatings.submitPeerRatings({
          matchId: praised.match.id,
          raterId: rater.id,
          ratings: [{ userId: praised.a1.id, score: 5 }],
        });
      }
      await closeDisputeWindow(db, praised.match.id);
      await results.finalizeResult(praised.match.id);
      const withPeers = (await getRating(db, praised.a1.id)).rating;

      expect(withPeers).toBeGreaterThan(withoutPeers);
    });
  });
});
