import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AiDifficulty } from '@/ai/aiDifficulty';
import { AI_DIFFICULTIES } from '@/ai/aiDifficulty';

import { createSeededRandom, playHeadlessGame } from './headlessGame';

/**
 * Whole games between AI seats, seeded so every run replays the same deals and
 * the same choices. Short stock piles keep each game to a few hundred ms.
 */
const STOCK_SIZE = 10;

const playSeededGame = (seed: number, seats: readonly AiDifficulty[]) => {
  vi.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));

  try {
    return playHeadlessGame(seats, STOCK_SIZE);
  } finally {
    vi.restoreAllMocks();
  }
};

describe('difficulty simulation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hard beats easy in the large majority of games', () => {
    const games = 10;
    let hardWins = 0;

    for (let game = 0; game < games; game++) {
      // Alternate who plays first, so the first-player edge cancels out.
      const hardSeat = game % 2;
      const seats: AiDifficulty[] = hardSeat === 0 ? ['hard', 'easy'] : ['easy', 'hard'];
      const { winnerIndex } = playSeededGame(1000 + game, seats);

      if (winnerIndex === hardSeat) {
        hardWins++;
      }
    }

    // Measured over 60 seeds: hard wins ~95 % of games against easy.
    expect(hardWins).toBeGreaterThanOrEqual(8);
  }, 30_000);

  it.each(AI_DIFFICULTIES)(
    '%s finishes games with legal moves only and never discards a Skip-Bo',
    (difficulty) => {
      // playHeadlessGame throws on an illegal move or a seat that keeps the turn.
      const { winnerIndex, finalState, actions } = playSeededGame(42, [difficulty, 'easy']);

      expect(finalState.gameIsOver).toBe(true);
      expect(winnerIndex).not.toBeNull();

      const skipBoDiscards = actions.filter(
        ({ action, stateBefore }) => action.type === 'DISCARD_CARD' && stateBefore.selectedCard?.card.isSkipBo,
      );
      expect(skipBoDiscards).toEqual([]);
    },
    30_000,
  );
});
