import { describe, expect, it } from "vitest";
import {
  RATING_RULES,
  expectedScore,
  rateMatch,
  type RatingInputs,
} from "../../src/modules/ratings/engine.js";

/** An even match between two settled players, drawn 1-1, nothing else. */
function baseline(overrides: Partial<RatingInputs> = {}): RatingInputs {
  return {
    rating: 1200,
    matchesPlayed: 50,
    teamAverage: 1200,
    opponentAverage: 1200,
    teamScore: 1,
    opponentScore: 1,
    goals: 0,
    assists: 0,
    cleanSheet: false,
    peer: null,
    ...overrides,
  };
}

describe("rating engine", () => {
  describe("expected score", () => {
    it("is an even split between equal teams", () => {
      expect(expectedScore(1200, 1200)).toBe(0.5);
    });

    it("favours the stronger team", () => {
      expect(expectedScore(1400, 1200)).toBeGreaterThan(0.5);
      expect(expectedScore(1200, 1400)).toBeLessThan(0.5);
    });

    it("gives a 400-point gap roughly ten to one", () => {
      expect(expectedScore(1600, 1200)).toBeCloseTo(0.909, 2);
    });
  });

  describe("the team result", () => {
    it("leaves an evenly matched draw almost untouched", () => {
      expect(rateMatch(baseline()).delta).toBe(0);
    });

    it("rewards beating a stronger side more than beating a weaker one", () => {
      const upset = rateMatch(
        baseline({ teamAverage: 1100, opponentAverage: 1400, teamScore: 1, opponentScore: 0 })
      );
      const expectedWin = rateMatch(
        baseline({ teamAverage: 1400, opponentAverage: 1100, teamScore: 1, opponentScore: 0 })
      );

      expect(upset.delta).toBeGreaterThan(expectedWin.delta);
    });

    it("punishes losing to a weaker side more than losing to a stronger one", () => {
      const badLoss = rateMatch(
        baseline({ teamAverage: 1400, opponentAverage: 1100, teamScore: 0, opponentScore: 1 })
      );
      const fairLoss = rateMatch(
        baseline({ teamAverage: 1100, opponentAverage: 1400, teamScore: 0, opponentScore: 1 })
      );

      expect(badLoss.delta).toBeLessThan(fairLoss.delta);
    });

    it("counts a thrashing for more than a narrow win, up to a ceiling", () => {
      const narrow = rateMatch(baseline({ teamScore: 1, opponentScore: 0 }));
      const comfortable = rateMatch(baseline({ teamScore: 3, opponentScore: 0 }));
      const rout = rateMatch(baseline({ teamScore: 9, opponentScore: 0 }));

      expect(comfortable.delta).toBeGreaterThan(narrow.delta);
      expect(rout.breakdown.goalDifferenceMultiplier).toBe(
        RATING_RULES.MAX_GOAL_DIFFERENCE_MULTIPLIER
      );
      expect(comfortable.breakdown.goalDifferenceMultiplier).toBe(
        RATING_RULES.MAX_GOAL_DIFFERENCE_MULTIPLIER
      );
    });

    it("moves a newcomer twice as far as a settled player", () => {
      const newcomer = rateMatch(baseline({ matchesPlayed: 0, teamScore: 1, opponentScore: 0 }));
      const veteran = rateMatch(baseline({ matchesPlayed: 50, teamScore: 1, opponentScore: 0 }));

      expect(newcomer.breakdown.kFactor).toBe(RATING_RULES.PROVISIONAL_K);
      expect(veteran.breakdown.kFactor).toBe(RATING_RULES.SETTLED_K);
      expect(newcomer.delta).toBe(veteran.delta * 2);
    });

    it("treats the tenth match as the last provisional one", () => {
      expect(rateMatch(baseline({ matchesPlayed: 9 })).breakdown.kFactor).toBe(
        RATING_RULES.PROVISIONAL_K
      );
      expect(rateMatch(baseline({ matchesPlayed: 10 })).breakdown.kFactor).toBe(
        RATING_RULES.SETTLED_K
      );
    });
  });

  describe("the individual bonus", () => {
    it("pays for goals, assists and a clean sheet", () => {
      expect(rateMatch(baseline({ goals: 1 })).breakdown.individual).toBe(2);
      expect(rateMatch(baseline({ assists: 1 })).breakdown.individual).toBe(1);
      expect(rateMatch(baseline({ cleanSheet: true })).breakdown.individual).toBe(1);
    });

    it("stops a striker out-earning the rest of the pitch", () => {
      const hatTrick = rateMatch(baseline({ goals: 3 }));
      const double = rateMatch(baseline({ goals: 6, assists: 4, cleanSheet: true }));

      expect(hatTrick.breakdown.individual).toBe(RATING_RULES.MAX_INDIVIDUAL_BONUS);
      expect(double.breakdown.individual).toBe(RATING_RULES.MAX_INDIVIDUAL_BONUS);
    });
  });

  describe("the peer adjustment", () => {
    it("ignores fewer than three opinions, however glowing", () => {
      expect(rateMatch(baseline({ peer: { average: 5, count: 1 } })).breakdown.peer).toBe(0);
      expect(rateMatch(baseline({ peer: { average: 5, count: 2 } })).breakdown.peer).toBe(0);
      expect(rateMatch(baseline({ peer: { average: 5, count: 3 } })).breakdown.peer).toBeGreaterThan(
        0
      );
    });

    it("treats a middling score as no opinion at all", () => {
      expect(rateMatch(baseline({ peer: { average: 3, count: 5 } })).breakdown.peer).toBe(0);
    });

    it("runs from full marks to none within its ceiling", () => {
      expect(rateMatch(baseline({ peer: { average: 5, count: 5 } })).breakdown.peer).toBe(
        RATING_RULES.MAX_PEER_ADJUSTMENT
      );
      expect(rateMatch(baseline({ peer: { average: 1, count: 5 } })).breakdown.peer).toBe(
        -RATING_RULES.MAX_PEER_ADJUSTMENT
      );
    });
  });

  describe("the result it hands back", () => {
    it("reports a delta that matches the rating it produced", () => {
      const change = rateMatch(baseline({ teamScore: 3, opponentScore: 0, goals: 2 }));

      expect(change.newRating).toBe(1200 + change.delta);
      expect(change.delta).toBeGreaterThan(0);
    });

    it("never drives a rating below the floor, and says so in the delta", () => {
      const change = rateMatch(
        baseline({
          rating: RATING_RULES.RATING_FLOOR,
          teamAverage: 1500,
          opponentAverage: 1000,
          teamScore: 0,
          opponentScore: 5,
          peer: { average: 1, count: 5 },
        })
      );

      expect(change.newRating).toBe(RATING_RULES.RATING_FLOOR);
      // The delta is what actually happened, not what the formula wanted.
      expect(change.delta).toBe(0);
    });

    it("shows its working, so any rating can be explained later", () => {
      const change = rateMatch(
        baseline({ teamScore: 2, opponentScore: 0, goals: 1, peer: { average: 4, count: 4 } })
      );

      expect(change.breakdown).toMatchObject({
        actual: 1,
        kFactor: RATING_RULES.SETTLED_K,
        individual: 2,
        peer: 2.5,
      });
      expect(change.breakdown.expected).toBeCloseTo(0.5, 2);
    });
  });
});
