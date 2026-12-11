import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialGameState, type Card, type GameState } from '@skipbo/game-core';

import { suggestMove } from '@/ai/suggestMove';

const card = (value: number, isSkipBo = false): Card => ({ value, isSkipBo });

/** The human (seat 0) to play, with empty build piles and an AI opponent. */
const humanTurn = (): GameState => {
  const state = initialGameState();

  state.currentPlayerIndex = 0;
  state.deck = [];
  state.completedBuildPiles = [];
  state.selectedCard = null;
  state.buildPiles = [[], [], [], []];
  state.players[0] = {
    ...state.players[0],
    isAI: false,
    stockPile: [card(9), card(1)],
    hand: [card(7), card(8), null, null, null],
    discardPiles: [[], [], [], []],
  };

  return state;
};

describe('suggestMove', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('advises the human seat, even though it is not an AI', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);

    expect(suggestMove(humanTurn())).toEqual({
      source: 'stock',
      index: 1,
      target: { kind: 'build', index: 0 },
    });
  });

  it('suggests a discard, with its destination, when nothing plays', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const state = humanTurn();
    state.players[0].stockPile = [card(9)];

    const suggestion = suggestMove(state);

    expect(suggestion).toMatchObject({ source: 'hand', target: { kind: 'discard' } });
    expect(suggestion?.discardPileIndex).toBeUndefined();
  });

  it('names the discard pile a discard-pile card is taken from', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const state = humanTurn();
    state.players[0].stockPile = [card(9), card(3)];
    state.players[0].discardPiles = [[], [], [card(5), card(1)], []];

    expect(suggestMove(state)).toMatchObject({
      source: 'discard',
      index: 1,
      discardPileIndex: 2,
      target: { kind: 'build' },
    });
  });

  it('ignores whatever card the player is already holding', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const state = humanTurn();
    state.selectedCard = { card: card(7), source: 'hand', index: 0 };

    expect(suggestMove(state)).toMatchObject({ source: 'stock', target: { kind: 'build' } });
    // The caller's state is not touched.
    expect(state.selectedCard).toEqual({ card: card(7), source: 'hand', index: 0 });
  });

  it('has nothing to suggest once the game is over', () => {
    const state = humanTurn();
    state.gameIsOver = true;

    expect(suggestMove(state)).toBeNull();
  });

  it('has nothing to suggest with no card to move', () => {
    const state = humanTurn();
    state.players[0].stockPile = [card(9)];
    state.players[0].hand = [null, null, null, null, null];

    expect(suggestMove(state)).toBeNull();
  });
});
