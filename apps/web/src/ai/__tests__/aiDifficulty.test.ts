import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialGameState, type GameState } from '@skipbo/game-core';

import { deriveProfile, getAIProfile, rollBlunder } from '@/ai/aiConfig';
import { AI_DIFFICULTIES, DEFAULT_AI_DIFFICULTY, isAiDifficulty } from '@/ai/aiDifficulty';
import { chooseMove, computeBestMove } from '@/ai/computeBestMove';

const OPPONENT_WEIGHTS = [
  'opponentPressurePenalty',
  'opponentStockPlayablePenalty',
  'opponentNearStockPenalty',
  'opponentPlayableDiscardPenalty',
  'opponentStockFollowUpPenalty',
] as const;

/** AI seat 1 holds a playable stock `1` and a hand card that cannot play. */
const playableStockState = (): GameState => {
  const state = initialGameState();

  state.currentPlayerIndex = 1;
  state.deck = [];
  state.completedBuildPiles = [];
  state.selectedCard = null;
  state.buildPiles = [[], [], [], []];
  state.players[1] = {
    ...state.players[1],
    isAI: true,
    stockPile: [
      { value: 9, isSkipBo: false },
      { value: 1, isSkipBo: false },
    ],
    hand: [{ value: 7, isSkipBo: false }, null, null, null, null],
    discardPiles: [[], [], [], []],
  };

  return state;
};

describe('AI difficulty profiles', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to the historical hard profile', () => {
    expect(DEFAULT_AI_DIFFICULTY).toBe('hard');
    expect(getAIProfile()).toBe(getAIProfile('hard'));

    const hard = getAIProfile('hard');
    expect(hard.difficulty).toBe('hard');
    expect(hard.searchDepth).toBe(4);
    expect(hard.randomness).toEqual({
      buildPileScoreWindow: 2,
      discardPileScoreWindow: 2,
      discardCardScoreWindow: 1.5,
      searchScoreWindow: 3,
    });
    expect(hard.blunders).toEqual({ overlookStockChance: 0, randomDiscardChance: 0 });
    expect(hard.stockWinBonus).toBe(5000);
    expect(hard.weights.opponentStockPlayablePenalty).toBe(26);
  });

  it('resolves one profile per difficulty, each weaker than the one above', () => {
    const [easy, normal, hard] = AI_DIFFICULTIES.map((difficulty) => getAIProfile(difficulty));

    expect(AI_DIFFICULTIES.map((difficulty) => getAIProfile(difficulty).difficulty)).toEqual(AI_DIFFICULTIES);

    expect(easy.searchDepth).toBeLessThan(normal.searchDepth);
    expect(normal.searchDepth).toBeLessThan(hard.searchDepth);
    expect(easy.searchDepth).toBeGreaterThanOrEqual(1);

    expect(easy.randomness.searchScoreWindow).toBeGreaterThan(normal.randomness.searchScoreWindow);
    expect(normal.randomness.searchScoreWindow).toBeGreaterThan(hard.randomness.searchScoreWindow);

    expect(easy.blunders.overlookStockChance).toBeGreaterThan(normal.blunders.overlookStockChance);
    expect(easy.blunders.randomDiscardChance).toBeGreaterThan(normal.blunders.randomDiscardChance);
    expect(easy.blunders.overlookStockChance).toBeLessThan(1);

    for (const key of OPPONENT_WEIGHTS) {
      expect(easy.weights[key]).toBe(0);
      expect(normal.weights[key]).toBeGreaterThan(0);
      expect(normal.weights[key]).toBeLessThan(hard.weights[key]);
    }

    // The win bonus is what makes any winning line beat any heuristic: never weakened.
    expect(easy.stockWinBonus).toBe(hard.stockWinBonus);
    expect(easy.weights.playFromStockBonus).toBe(hard.weights.playFromStockBonus);
  });

  it('derives a profile without touching the base one', () => {
    const hard = getAIProfile('hard');
    const snapshot = structuredClone(hard);

    const derived = deriveProfile(hard, 'easy', {
      searchDepth: 1,
      randomness: { ...hard.randomness, searchScoreWindow: 99 },
      opponentAwareness: 0.5,
      discardCare: 2,
      blunders: { overlookStockChance: 0.5, randomDiscardChance: 0 },
    });

    expect(hard).toEqual(snapshot);
    expect(derived.difficulty).toBe('easy');
    expect(derived.weights.opponentPressurePenalty).toBe(hard.weights.opponentPressurePenalty * 0.5);
    expect(derived.weights.neededSoonPenalty).toBe(hard.weights.neededSoonPenalty * 2);
    expect(derived.weights.completePileBonus).toBe(hard.weights.completePileBonus);
  });

  it('validates stored difficulty values', () => {
    expect(isAiDifficulty('easy')).toBe(true);
    expect(isAiDifficulty('expert')).toBe(false);
    expect(isAiDifficulty(2)).toBe(false);
  });
});

describe('rollBlunder', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('never draws a random number for a mistake the profile cannot make', () => {
    const random = vi.spyOn(Math, 'random');

    expect(rollBlunder(0)).toBe(false);
    expect(random).not.toHaveBeenCalled();
  });

  it('happens when the draw falls under the chance', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValueOnce(0.9);

    expect(rollBlunder(0.5)).toBe(true);
    expect(rollBlunder(0.5)).toBe(false);
  });
});

describe('difficulty in move selection', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('hard always plays a playable stock card', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    expect(chooseMove(playableStockState(), getAIProfile('hard'))).toMatchObject({
      type: 'SELECT_CARD',
      source: 'stock',
    });
  });

  it('easy can overlook a playable stock card, and still ends its turn with a legal discard', () => {
    // 0 rolls every blunder: the stock is overlooked, and the discard is any legal one.
    vi.spyOn(Math, 'random').mockReturnValue(0);

    expect(chooseMove(playableStockState(), getAIProfile('easy'))).toEqual({
      type: 'SELECT_CARD',
      source: 'hand',
      index: 0,
      discardPileIndex: undefined,
      plannedBuildPileIndex: undefined,
      plannedDiscardPileIndex: 0,
    });
  });

  it('easy sees its stock card when the blunder does not roll', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    expect(chooseMove(playableStockState(), getAIProfile('easy'))).toMatchObject({
      type: 'SELECT_CARD',
      source: 'stock',
    });
  });

  it('computeBestMove plays at the requested difficulty', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const easyMove = computeBestMove(playableStockState(), { difficulty: 'easy' });
    const defaultMove = computeBestMove(playableStockState());
    await vi.runAllTimersAsync();

    await expect(easyMove).resolves.toMatchObject({ source: 'hand', plannedDiscardPileIndex: 0 });
    await expect(defaultMove).resolves.toMatchObject({ source: 'stock' });
  });

  it('chooseMove evaluates a human seat too (computeBestMove does not)', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const state = playableStockState();
    state.players[1] = { ...state.players[1], isAI: false };

    expect(chooseMove(state)).toMatchObject({ type: 'SELECT_CARD', source: 'stock' });

    const move = computeBestMove(state);
    await vi.runAllTimersAsync();
    await expect(move).resolves.toEqual({ type: 'END_TURN' });
  });
});
