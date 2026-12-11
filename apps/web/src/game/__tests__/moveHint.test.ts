import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialGameState, type Card, type GameState } from '@skipbo/game-core';

import {
  canRequestMoveHint,
  createMoveHint,
  describeMoveSuggestion,
  getBoardKey,
  getMoveHintAttributeValue,
  isHintedSelection,
  isMoveHintCurrent,
} from '@/game/moveHint';

const card = (value: number, isSkipBo = false): Card => ({ value, isSkipBo });

/** The local player (seat 0) to play: a playable stock `1`, two dead hand cards. */
const localTurn = (): GameState => {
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
    discardPiles: [[card(4)], [], [], []],
  };

  return state;
};

describe('canRequestMoveHint', () => {
  it('allows a hint on the local turn once the board has settled', () => {
    expect(canRequestMoveHint(localTurn(), true)).toBe(true);
    expect(canRequestMoveHint(localTurn(), false)).toBe(false);
  });

  it('refuses on an opponent turn, after the game, and for an AI seat', () => {
    const opponentTurn = { ...localTurn(), currentPlayerIndex: 1 };
    const finished = { ...localTurn(), gameIsOver: true };
    const aiSeat = localTurn();
    aiSeat.players[0] = { ...aiSeat.players[0], isAI: true };

    expect(canRequestMoveHint(opponentTurn, true)).toBe(false);
    expect(canRequestMoveHint(finished, true)).toBe(false);
    expect(canRequestMoveHint(aiSeat, true)).toBe(false);
  });
});

describe('getBoardKey', () => {
  it('ignores the selection but sees every move', () => {
    const state = localTurn();
    const key = getBoardKey(state);

    expect(getBoardKey({ ...state, selectedCard: { card: card(7), source: 'hand', index: 0 } })).toBe(key);
    expect(getBoardKey({ ...state, buildPiles: [[card(1)], [], [], []] })).not.toBe(key);
    expect(getBoardKey({ ...state, currentPlayerIndex: 1 })).not.toBe(key);

    const discarded = localTurn();
    discarded.players[0].hand = [null, card(8), null, null, null];
    discarded.players[0].discardPiles = [[card(4), card(7)], [], [], []];
    expect(getBoardKey(discarded)).not.toBe(key);

    const redrawn = localTurn();
    redrawn.players[0].hand = [card(0, true), card(8), null, null, null];
    expect(getBoardKey(redrawn)).not.toBe(key);
  });
});

describe('createMoveHint', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('pins the suggestion to the board it was computed for', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const state = localTurn();

    expect(createMoveHint(state)).toEqual({
      source: 'stock',
      index: 1,
      target: { kind: 'build', index: 0 },
      boardKey: getBoardKey(state),
      description: 'Indice : jouez le 1 de votre talon sur la pile de construction 1.',
    });
  });

  it('gives nothing when no hint may be asked for', () => {
    expect(createMoveHint({ ...localTurn(), currentPlayerIndex: 1 })).toBeNull();
  });

  it('gives nothing when there is nothing to suggest', () => {
    const state = localTurn();
    state.players[0].stockPile = [card(9)];
    state.players[0].hand = [null, null, null, null, null];
    state.players[0].discardPiles = [[], [], [], []];

    expect(createMoveHint(state)).toBeNull();
  });
});

describe('isHintedSelection', () => {
  const discardHint = {
    source: 'discard' as const,
    index: 0,
    discardPileIndex: 2,
    target: { kind: 'build' as const, index: 1 },
  };

  it('matches the hinted card only', () => {
    expect(isHintedSelection(discardHint, null)).toBe(false);
    expect(isHintedSelection(discardHint, { card: card(4), source: 'discard', index: 0, discardPileIndex: 2 })).toBe(
      true,
    );
    expect(isHintedSelection(discardHint, { card: card(4), source: 'discard', index: 0, discardPileIndex: 1 })).toBe(
      false,
    );
    expect(isHintedSelection(discardHint, { card: card(4), source: 'hand', index: 0 })).toBe(false);
  });

  it('does not compare discard piles for a hand or stock card', () => {
    const handHint = { source: 'hand' as const, index: 3, target: { kind: 'discard' as const, index: 0 } };

    expect(isHintedSelection(handHint, { card: card(4), source: 'hand', index: 3 })).toBe(true);
    expect(isHintedSelection(handHint, { card: card(4), source: 'hand', index: 2 })).toBe(false);
  });
});

describe('isMoveHintCurrent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const hintedBoard = () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const state = localTurn();
    const hint = createMoveHint(state);

    if (!hint) {
      throw new Error('expected a hint');
    }

    const selected: GameState = {
      ...state,
      selectedCard: { card: card(1), source: 'stock', index: 1 },
    };

    return { hint, selected };
  };

  it('holds while the hinted card is selected on an unchanged board', () => {
    const { hint, selected } = hintedBoard();

    expect(isMoveHintCurrent(hint, selected)).toBe(true);
  });

  it('retires once the selection moves, the board changes or the turn passes', () => {
    const { hint, selected } = hintedBoard();

    expect(isMoveHintCurrent(hint, { ...selected, selectedCard: null })).toBe(false);
    expect(isMoveHintCurrent(hint, { ...selected, selectedCard: { card: card(7), source: 'hand', index: 0 } })).toBe(
      false,
    );
    expect(isMoveHintCurrent(hint, { ...selected, buildPiles: [[card(1)], [], [], []] })).toBe(false);
    expect(isMoveHintCurrent(hint, { ...selected, currentPlayerIndex: 1 })).toBe(false);
  });
});

describe('getMoveHintAttributeValue', () => {
  it('names the pile kind and index', () => {
    expect(getMoveHintAttributeValue({ kind: 'build', index: 2 })).toBe('build-2');
    expect(getMoveHintAttributeValue({ kind: 'discard', index: 0 })).toBe('discard-0');
  });
});

describe('describeMoveSuggestion', () => {
  it('names the card, its pile and the destination as the board labels them', () => {
    const state = localTurn();
    state.players[0].hand = [card(7), card(0, true), null, null, null];

    expect(describeMoveSuggestion({ source: 'hand', index: 0, target: { kind: 'discard', index: 1 } }, state)).toBe(
      'Indice : défaussez le 7 de votre main sur la défausse 2.',
    );
    expect(describeMoveSuggestion({ source: 'hand', index: 1, target: { kind: 'build', index: 3 } }, state)).toBe(
      'Indice : jouez le Skip-Bo de votre main sur la pile de construction 4.',
    );
    expect(
      describeMoveSuggestion(
        { source: 'discard', index: 0, discardPileIndex: 0, target: { kind: 'build', index: 0 } },
        state,
      ),
    ).toBe('Indice : jouez le 4 de votre défausse 1 sur la pile de construction 1.');
  });

  it('falls back to « la carte » when the card cannot be found', () => {
    const state = localTurn();

    expect(describeMoveSuggestion({ source: 'discard', index: 0, target: { kind: 'build', index: 0 } }, state)).toBe(
      'Indice : jouez la carte de votre défausse sur la pile de construction 1.',
    );
    expect(describeMoveSuggestion({ source: 'hand', index: 4, target: { kind: 'build', index: 0 } }, state)).toBe(
      'Indice : jouez la carte de votre main sur la pile de construction 1.',
    );
  });
});
