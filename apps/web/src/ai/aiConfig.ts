import { DEFAULT_AI_DIFFICULTY, type AiDifficulty } from './aiDifficulty';

export interface AIWeights {
  stockStateBonus: number;
  stockGapPenalty: number;
  skipBoRetentionBonus: number;
  opponentPressurePenalty: number;
  opponentStockPlayablePenalty: number;
  opponentNearStockPenalty: number;
  opponentPlayableDiscardPenalty: number;
  opponentStockFollowUpPenalty: number;
  playableTopDiscardBonus: number;
  discardOrganizationBonus: number;
  duplicateDiscardBonus: number;
  neededSoonPenalty: number;
  stockBridgePenalty: number;
  highValueDiscardBonus: number;
  emptyPileBonus: number;
  newPilePenalty: number;
  sameValueDiscardPileBonus: number;
  sequentialDiscardPileBonus: number;
  sameBandDiscardPileBonus: number;
  mismatchedDiscardPilePenalty: number;
  buryUsefulCardPenalty: number;
  clearDiscardPileBonus: number;
  revealPlayableBonus: number;
  revealStockBridgeBonus: number;
  completePileBonus: number;
  playFromStockBonus: number;
  playFromDiscardBonus: number;
  useSkipBoPenalty: number;
  redundantSkipBoPenalty: number;
}

export interface AIRandomness {
  buildPileScoreWindow: number;
  discardPileScoreWindow: number;
  discardCardScoreWindow: number;
  searchScoreWindow: number;
}

/**
 * Deliberate, human-like mistakes. Each chance is rolled once per decision (one
 * `computeBestMove` call), and only when the mistake is actually possible, so a
 * profile with every chance at 0 never consumes a random number for them.
 */
export interface AIBlunders {
  /** Chance that a playable top stock card is overlooked for this decision. */
  overlookStockChance: number;
  /** Chance that a chosen discard is replaced by any legal discard. */
  randomDiscardChance: number;
}

/**
 * Everything that makes one AI seat play the way it does. Passed explicitly
 * through the search rather than read from a module global, so seats with
 * different difficulties can share a table.
 */
export interface AIProfile {
  difficulty: AiDifficulty;
  weights: AIWeights;
  /** Plays chained per decision by the turn search (1 = greedy). */
  searchDepth: number;
  /** Score windows within which a near-best option is picked at random. */
  randomness: AIRandomness;
  /**
   * Score added to a state where the AI (or subtracted when an opponent) has
   * emptied their stock pile. Large enough to dominate the search heuristics
   * so any winning line is preferred over any positional gain.
   */
  stockWinBonus: number;
  blunders: AIBlunders;
}

/** The weights that read the opponents' boards (threats, stock pressure). */
const OPPONENT_WEIGHT_KEYS = [
  'opponentPressurePenalty',
  'opponentStockPlayablePenalty',
  'opponentNearStockPenalty',
  'opponentPlayableDiscardPenalty',
  'opponentStockFollowUpPenalty',
] as const satisfies ReadonlyArray<keyof AIWeights>;

/** The weights that keep discards and reveals tidy for the AI's own stock. */
const DISCARD_CARE_WEIGHT_KEYS = [
  'neededSoonPenalty',
  'stockBridgePenalty',
  'buryUsefulCardPenalty',
  'revealStockBridgeBonus',
  'sameValueDiscardPileBonus',
  'sequentialDiscardPileBonus',
] as const satisfies ReadonlyArray<keyof AIWeights>;

const HARD_PROFILE: AIProfile = {
  difficulty: 'hard',
  weights: {
    stockStateBonus: 30,
    stockGapPenalty: 5,
    skipBoRetentionBonus: 7,
    opponentPressurePenalty: 14,
    opponentStockPlayablePenalty: 26,
    opponentNearStockPenalty: 6,
    opponentPlayableDiscardPenalty: 8,
    opponentStockFollowUpPenalty: 12,
    playableTopDiscardBonus: 4,
    discardOrganizationBonus: 2,
    duplicateDiscardBonus: 6,
    neededSoonPenalty: 16,
    stockBridgePenalty: 10,
    highValueDiscardBonus: 4,
    emptyPileBonus: 5,
    newPilePenalty: 2,
    sameValueDiscardPileBonus: 7,
    sequentialDiscardPileBonus: 3,
    sameBandDiscardPileBonus: 2,
    mismatchedDiscardPilePenalty: 3,
    buryUsefulCardPenalty: 8,
    clearDiscardPileBonus: 5,
    revealPlayableBonus: 10,
    revealStockBridgeBonus: 8,
    completePileBonus: 16,
    playFromStockBonus: 26,
    playFromDiscardBonus: 8,
    useSkipBoPenalty: 10,
    redundantSkipBoPenalty: 18,
  },
  searchDepth: 4,
  randomness: {
    buildPileScoreWindow: 2,
    discardPileScoreWindow: 2,
    discardCardScoreWindow: 1.5,
    searchScoreWindow: 3,
  },
  stockWinBonus: 5000,
  blunders: {
    overlookStockChance: 0,
    randomDiscardChance: 0,
  },
};

interface ProfileAdjustments {
  searchDepth: number;
  randomness: AIRandomness;
  /** Multiplier on every opponent-reading weight (0 ignores the opponents). */
  opponentAwareness: number;
  /** Multiplier on the weights that keep the AI's own discards tidy. */
  discardCare: number;
  blunders: AIBlunders;
}

const scaleWeights = (weights: AIWeights, keys: ReadonlyArray<keyof AIWeights>, factor: number): Partial<AIWeights> =>
  Object.fromEntries(keys.map((key) => [key, weights[key] * factor]));

/**
 * Weaker profiles are derived from `hard` rather than written out in full, so
 * a retune of the reference profile carries over to every difficulty.
 */
export const deriveProfile = (
  base: AIProfile,
  difficulty: AiDifficulty,
  adjustments: ProfileAdjustments,
): AIProfile => ({
  ...base,
  difficulty,
  weights: {
    ...base.weights,
    ...scaleWeights(base.weights, OPPONENT_WEIGHT_KEYS, adjustments.opponentAwareness),
    ...scaleWeights(base.weights, DISCARD_CARE_WEIGHT_KEYS, adjustments.discardCare),
  },
  searchDepth: adjustments.searchDepth,
  randomness: adjustments.randomness,
  blunders: adjustments.blunders,
});

const PROFILES: Record<AiDifficulty, AIProfile> = {
  hard: HARD_PROFILE,
  // Plans two plays ahead instead of four, reads the opponents at half
  // strength and settles for clearly sub-best moves more often. Still never
  // misses its own stock card.
  normal: deriveProfile(HARD_PROFILE, 'normal', {
    searchDepth: 2,
    randomness: {
      buildPileScoreWindow: 4,
      discardPileScoreWindow: 5,
      discardCardScoreWindow: 4,
      searchScoreWindow: 15,
    },
    opponentAwareness: 0.25,
    discardCare: 0.5,
    blunders: {
      overlookStockChance: 0.1,
      randomDiscardChance: 0.15,
    },
  }),
  // Greedy (one play at a time), blind to the opponents, careless with its
  // discards, and sometimes simply doesn't see that its stock card plays. Every
  // move is still legal and every turn still ends with a discard.
  easy: deriveProfile(HARD_PROFILE, 'easy', {
    searchDepth: 1,
    randomness: {
      buildPileScoreWindow: 8,
      discardPileScoreWindow: 10,
      discardCardScoreWindow: 8,
      searchScoreWindow: 30,
    },
    opponentAwareness: 0,
    discardCare: 0.25,
    blunders: {
      overlookStockChance: 0.25,
      randomDiscardChance: 0.3,
    },
  }),
};

export const getAIProfile = (difficulty: AiDifficulty = DEFAULT_AI_DIFFICULTY): AIProfile => PROFILES[difficulty];

const delays = {
  beforeMove: 300,
  afterCardSelection: 400,
};

export const getDelay = (delayType: keyof typeof delays): number => delays[delayType];

/**
 * Rolls a blunder. A chance of 0 never touches the random source, which keeps
 * the `hard` profile's sequence of random draws exactly what it was before
 * difficulties existed.
 */
export const rollBlunder = (chance: number): boolean => chance > 0 && Math.random() < chance;
