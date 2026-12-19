/**
 * How one match moves one player's rating.
 *
 * Pure on purpose, like the penalty ladder: every number it needs is
 * passed in, so the formula can be argued about and tested on its own,
 * and the service is left to do nothing but read and write.
 */

export const RATING_RULES = {
  /** Moves a newcomer's rating fast until they have a track record. */
  PROVISIONAL_K: 40,
  SETTLED_K: 20,
  /** Matches played before a rating is taken seriously. */
  PROVISIONAL_MATCHES: 10,
  /** A thrashing counts for more than a one-goal win, but only so much. */
  MAX_GOAL_DIFFERENCE_MULTIPLIER: 1.5,
  GOAL_DIFFERENCE_STEP: 0.25,
  /** Ceiling on what goals, assists and clean sheets can be worth. */
  MAX_INDIVIDUAL_BONUS: 5,
  POINTS_PER_GOAL: 2,
  POINTS_PER_ASSIST: 1,
  POINTS_PER_CLEAN_SHEET: 1,
  /** Ceiling on what teammates' opinions can be worth, either way. */
  MAX_PEER_ADJUSTMENT: 5,
  /** Below this many opinions, peer scores are noise and are ignored. */
  MIN_PEER_RATINGS: 3,
  /** A neutral peer score, around which the adjustment pivots. */
  NEUTRAL_PEER_SCORE: 3,
  /** No result can push a rating below this. */
  RATING_FLOOR: 100,
};

export interface PeerFeedback {
  /** Already trimmed of its highest and lowest score by the caller. */
  average: number;
  /** How many people rated them, before trimming. */
  count: number;
}

export interface RatingInputs {
  rating: number;
  matchesPlayed: number;
  teamAverage: number;
  opponentAverage: number;
  teamScore: number;
  opponentScore: number;
  goals: number;
  assists: number;
  cleanSheet: boolean;
  peer: PeerFeedback | null;
}

export interface RatingBreakdown {
  expected: number;
  actual: number;
  kFactor: number;
  goalDifferenceMultiplier: number;
  teamResult: number;
  individual: number;
  peer: number;
}

export interface RatingChange {
  delta: number;
  newRating: number;
  breakdown: RatingBreakdown;
}

/** The share of the points a team of this strength is expected to take. */
export function expectedScore(teamAverage: number, opponentAverage: number): number {
  return 1 / (1 + 10 ** ((opponentAverage - teamAverage) / 400));
}

/** 1 for a win, 0.5 for a draw, 0 for a loss. */
function actualScore(teamScore: number, opponentScore: number): number {
  if (teamScore > opponentScore) return 1;
  if (teamScore < opponentScore) return 0;
  return 0.5;
}

function goalDifferenceMultiplier(teamScore: number, opponentScore: number): number {
  const margin = Math.abs(teamScore - opponentScore);
  const scaled = 1 + Math.max(0, margin - 1) * RATING_RULES.GOAL_DIFFERENCE_STEP;
  return Math.min(scaled, RATING_RULES.MAX_GOAL_DIFFERENCE_MULTIPLIER);
}

/**
 * What the player themselves did, capped so that a striker on a hot day
 * can't out-earn the rest of the pitch through goals alone.
 */
function individualBonus(input: Pick<RatingInputs, "goals" | "assists" | "cleanSheet">): number {
  const raw =
    input.goals * RATING_RULES.POINTS_PER_GOAL +
    input.assists * RATING_RULES.POINTS_PER_ASSIST +
    (input.cleanSheet ? RATING_RULES.POINTS_PER_CLEAN_SHEET : 0);
  return Math.min(raw, RATING_RULES.MAX_INDIVIDUAL_BONUS);
}

/**
 * What their teammates thought, pivoting around a neutral 3.
 *
 * Ignored entirely below three opinions: with one or two, this is one
 * person's mood rather than a signal, and it would be the easiest part of
 * the system to abuse.
 */
function peerAdjustment(peer: PeerFeedback | null): number {
  if (!peer || peer.count < RATING_RULES.MIN_PEER_RATINGS) return 0;

  const spread = (RATING_RULES.MAX_PEER_ADJUSTMENT * 2) / 4; // 1..5 maps onto -5..+5
  const raw = (peer.average - RATING_RULES.NEUTRAL_PEER_SCORE) * spread;
  return Math.max(
    -RATING_RULES.MAX_PEER_ADJUSTMENT,
    Math.min(RATING_RULES.MAX_PEER_ADJUSTMENT, raw)
  );
}

/**
 * Three things decide the move, in order of how much they matter:
 * whether the team won against the odds, what the player contributed,
 * and what the people they played with made of them.
 */
export function rateMatch(input: RatingInputs): RatingChange {
  const expected = expectedScore(input.teamAverage, input.opponentAverage);
  const actual = actualScore(input.teamScore, input.opponentScore);
  const kFactor =
    input.matchesPlayed < RATING_RULES.PROVISIONAL_MATCHES
      ? RATING_RULES.PROVISIONAL_K
      : RATING_RULES.SETTLED_K;
  const multiplier = goalDifferenceMultiplier(input.teamScore, input.opponentScore);

  const teamResult = kFactor * multiplier * (actual - expected);
  const individual = individualBonus(input);
  const peer = peerAdjustment(input.peer);

  const delta = Math.round(teamResult + individual + peer);
  const newRating = Math.max(RATING_RULES.RATING_FLOOR, input.rating + delta);

  return {
    delta: newRating - input.rating,
    newRating,
    breakdown: {
      expected: round2(expected),
      actual,
      kFactor,
      goalDifferenceMultiplier: multiplier,
      teamResult: round2(teamResult),
      individual,
      peer: round2(peer),
    },
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
