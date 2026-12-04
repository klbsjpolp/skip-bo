import { describe, expect, it, vi } from 'vitest';

import { initialGameState, type Card, type GameState } from '@skipbo/game-core';

import { serializeClientGameView } from '@skipbo/skipbo-runtime';

import {
  applyOptimisticPlayView,
  attachReshuffle,
  getMaxDrawAnimationDuration,
  inferOpponentTransition,
  mergeOpponentRefillTransition,
  resolveSelectableCard,
  scheduleDrawAnimations,
  type DrawTransition,
} from '@/hooks/useOnlineSkipBoGame/helpers';

const transition = { cards: [{ value: 1, isSkipBo: false }], handIndices: [0], playerIndex: 1 };

const card = (value: number, isSkipBo = false): Card => ({ value, isSkipBo });

describe('scheduleDrawAnimations', () => {
  it('fires one animateDraws per transition with the base delay', () => {
    const driver = { animateDraws: vi.fn(async () => 0) };

    scheduleDrawAnimations(driver, [transition], 250);

    expect(driver.animateDraws).toHaveBeenCalledWith(1, transition.cards, [0], 500, 250, null);
  });

  it('warns instead of throwing when a draw animation rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const driver = { animateDraws: vi.fn(() => Promise.reject(new Error('boom'))) };

    scheduleDrawAnimations(driver, [transition]);
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith('Draw animation failed during online transition:', expect.any(Error));
    });
  });
});

describe('getMaxDrawAnimationDuration', () => {
  it('returns the max duration across transitions', () => {
    const driver = { calculateDrawsDuration: vi.fn((playerIndex: number) => (playerIndex === 1 ? 800 : 300)) };

    const max = getMaxDrawAnimationDuration(driver, [transition, { ...transition, playerIndex: 0 }], 100);

    expect(max).toBe(800);
    expect(driver.calculateDrawsDuration).toHaveBeenCalledWith(1, [0], 500, 100, null);
  });
});

describe('mergeOpponentRefillTransition', () => {
  // The opponent (seat 1) played the hand card at slot 2; the same view already
  // refilled that slot, so a null->card diff cannot see it.
  const statesWithOpponentHandPlay = (
    refilledSlot2: Card | null,
    nextHand: (Card | null)[] = [card(1), card(2), refilledSlot2, null, null],
  ): [GameState, GameState] => {
    const previousState = initialGameState();
    previousState.currentPlayerIndex = 1;
    previousState.selectedCard = { card: card(7), source: 'hand', index: 2 };
    previousState.players[1].hand = [card(1), card(2), card(7), null, null];

    const nextState = initialGameState();
    nextState.players[1].hand = nextHand;

    return [previousState, nextState];
  };

  it('adds a transition for the refilled slot when the opponent has no other draw', () => {
    const [previousState, nextState] = statesWithOpponentHandPlay(card(9));

    const merged = mergeOpponentRefillTransition([], previousState, nextState);

    expect(merged).toEqual([{ cards: [card(9)], handIndices: [2], playerIndex: 1 }]);
  });

  it('splices the refilled slot into an existing transition in hand order', () => {
    const [previousState, nextState] = statesWithOpponentHandPlay(card(9), [
      card(1),
      null,
      card(9),
      card(10),
      card(11),
    ]);
    const existing: DrawTransition[] = [{ cards: [card(10), card(11)], handIndices: [3, 4], playerIndex: 1 }];

    mergeOpponentRefillTransition(existing, previousState, nextState);

    expect(existing[0].handIndices).toEqual([2, 3, 4]);
    expect(existing[0].cards).toEqual([card(9), card(10), card(11)]);
  });

  it('appends when the refilled slot is after every already-detected draw', () => {
    const [previousState, nextState] = statesWithOpponentHandPlay(card(9));
    const existing: DrawTransition[] = [{ cards: [card(4)], handIndices: [0], playerIndex: 1 }];

    mergeOpponentRefillTransition(existing, previousState, nextState);

    expect(existing[0].handIndices).toEqual([0, 2]);
    expect(existing[0].cards).toEqual([card(4), card(9)]);
  });

  it('does not duplicate a slot the diff already picked up', () => {
    const [previousState, nextState] = statesWithOpponentHandPlay(card(9));
    const existing: DrawTransition[] = [{ cards: [card(9)], handIndices: [2], playerIndex: 1 }];

    mergeOpponentRefillTransition(existing, previousState, nextState);

    expect(existing[0].handIndices).toEqual([2]);
  });

  it('does nothing when the played slot was not refilled', () => {
    const [previousState, nextState] = statesWithOpponentHandPlay(null);

    expect(mergeOpponentRefillTransition([], previousState, nextState)).toEqual([]);
  });

  it('ignores plays from a non-hand source', () => {
    const [previousState, nextState] = statesWithOpponentHandPlay(card(9));
    previousState.selectedCard = { card: card(7), source: 'stock', index: 0 };

    expect(mergeOpponentRefillTransition([], previousState, nextState)).toEqual([]);
  });

  it('ignores the local seat — its own refill is handled optimistically', () => {
    const [previousState, nextState] = statesWithOpponentHandPlay(card(9));
    previousState.currentPlayerIndex = 0;

    expect(mergeOpponentRefillTransition([], previousState, nextState)).toEqual([]);
  });
});

describe('applyOptimisticPlayView', () => {
  // Seat 0 is about to play its only stock card onto an empty build pile, which
  // empties the stock and ends the game inside the reducer.
  const viewBeforeWinningPlay = (stockPile: Card[]) => {
    const state = initialGameState();

    state.currentPlayerIndex = 0;
    state.buildPiles = [[], [], [], []];
    state.completedBuildPiles = [];
    state.deck = [card(8), card(9)];
    state.players[0].hand = [null, null, null, null, null];
    state.players[0].stockPile = stockPile;
    state.players[1].isAI = false;
    state.selectedCard = { card: card(1), source: 'stock', index: 0 };

    return serializeClientGameView({
      gameState: state,
      room: {
        connectedSeats: [0, 1],
        currentSeatIndex: 0,
        disconnectedSeats: [],
        expiresAt: '2026-04-05T12:00:00.000Z',
        hostSeatIndex: 0,
        lobbySeats: [],
        roomCode: 'ABC',
        seatCapacity: 2,
        status: 'ACTIVE',
        version: 1,
      },
      viewerSeatIndex: 0,
    });
  };

  it('nulls the current seat when the optimistic play ends the game', () => {
    const optimistic = applyOptimisticPlayView(viewBeforeWinningPlay([card(1)]), 0, false);

    // The host nulls the seat once the game is over (hostRuntime's viewForSeat).
    // Carry the old seat through here and the optimistic view claims a turn is
    // in progress in a finished game until the host's echo corrects it.
    expect(optimistic.gameIsOver).toBe(true);
    expect(optimistic.room.currentSeatIndex).toBeNull();
  });

  it('keeps the current seat when the play leaves the game running', () => {
    const optimistic = applyOptimisticPlayView(viewBeforeWinningPlay([card(1), card(5)]), 0, false);

    expect(optimistic.gameIsOver).toBe(false);
    expect(optimistic.room.currentSeatIndex).toBe(0);
  });
});

describe('applyOptimisticPlayView for a hand-emptying play', () => {
  it('deals nothing and leaves the Pioche and Retrait for the host, completed pile included', () => {
    const state = initialGameState();
    state.currentPlayerIndex = 0;
    state.buildPiles = [Array.from({ length: 11 }, (_, i) => card(i + 1)), [], [], []];
    state.completedBuildPiles = [card(3)];
    state.deck = [card(8)];
    state.players[0].hand = [card(12), null, null, null, null];
    state.players[1].isAI = false;
    state.selectedCard = { card: card(12), source: 'hand', index: 0 };
    const view = serializeClientGameView({
      gameState: state,
      room: {
        connectedSeats: [0, 1],
        currentSeatIndex: 0,
        disconnectedSeats: [],
        expiresAt: '2026-04-05T12:00:00.000Z',
        hostSeatIndex: 0,
        lobbySeats: [],
        roomCode: 'ABC',
        seatCapacity: 2,
        status: 'ACTIVE',
        version: 1,
      },
      viewerSeatIndex: 0,
    });

    const optimistic = applyOptimisticPlayView(view, 0, true);

    expect(optimistic.players[0].hand).toEqual([null, null, null, null, null]);
    expect(optimistic.deck).toHaveLength(1);
    expect(optimistic.buildPiles[0]).toEqual([]);
    expect(optimistic.completedBuildPiles).toEqual([card(3), ...state.buildPiles[0], card(12)]);
  });
});

describe('attachReshuffle', () => {
  const states = (): [GameState, GameState] => {
    const previousState = initialGameState();
    previousState.deck = [card(1), card(2)];
    previousState.completedBuildPiles = [card(9), card(10), card(11)];
    previousState.currentPlayerIndex = 0;
    const nextState = initialGameState();
    // 2 + 3 reshuffled - 5 drawn = 0 left.
    nextState.deck = [];
    nextState.completedBuildPiles = [];
    nextState.currentPlayerIndex = 1;
    return [previousState, nextState];
  };
  const drawOf = (playerIndex: number, count: number): DrawTransition => ({
    cards: Array.from({ length: count }, (_, i) => card(i + 1)),
    handIndices: Array.from({ length: count }, (_, i) => i),
    playerIndex,
  });

  it('attaches the Remélange to the refill of the player now to play', () => {
    const [previousState, nextState] = states();
    const transitions = [drawOf(0, 0), drawOf(1, 5)].filter((t) => t.cards.length > 0);

    attachReshuffle(transitions, previousState, nextState);

    expect(transitions[0].reshuffle).toEqual({ drawIndex: 2, cards: [card(9), card(10), card(11)] });
  });

  it('adds the pile the move completed to the Retrait poured back', () => {
    const [previousState, nextState] = states();
    nextState.deck = Array.from({ length: 12 }, () => card(0));
    const transitions = [drawOf(1, 5)];

    attachReshuffle(transitions, previousState, nextState, [card(1), card(12)]);

    expect(transitions[0].reshuffle?.cards).toEqual([card(9), card(10), card(11), card(1), card(12)]);
  });

  it('attaches nothing when the Pioche only shrank by what was drawn', () => {
    const [previousState, nextState] = states();
    nextState.deck = [card(2)];
    nextState.completedBuildPiles = previousState.completedBuildPiles;
    const transitions = [drawOf(1, 1)];

    attachReshuffle(transitions, previousState, nextState);

    expect(transitions[0].reshuffle).toBeUndefined();
    expect(attachReshuffle([], previousState, nextState)).toEqual([]);
  });

  it('attaches nothing without a Retrait to pour back', () => {
    const [previousState, nextState] = states();
    previousState.completedBuildPiles = [];
    nextState.deck = [card(1), card(2), card(3)];
    const transitions = [drawOf(1, 1)];

    attachReshuffle(transitions, previousState, nextState);

    expect(transitions[0].reshuffle).toBeUndefined();
  });
});

describe('inferOpponentTransition across a Remélange', () => {
  it('still sees the completing play when the Remélange emptied the Retrait', () => {
    const eleven = Array.from({ length: 11 }, (_, i) => card(i + 1));
    const previousState = initialGameState();
    previousState.currentPlayerIndex = 1;
    previousState.buildPiles = [[], eleven, [], []];
    previousState.completedBuildPiles = [];
    previousState.deck = [card(4)];
    previousState.selectedCard = { card: card(12), source: 'hand', index: 0 };
    const nextState = initialGameState();
    nextState.currentPlayerIndex = 1;
    nextState.buildPiles = [[], [], [], []];
    nextState.completedBuildPiles = [];
    // 1 + 12 reshuffled - 5 drawn.
    nextState.deck = Array.from({ length: 8 }, () => card(0));
    nextState.players[1].discardPiles = previousState.players[1].discardPiles;

    const transition = inferOpponentTransition(previousState, nextState);

    expect(transition?.action).toEqual({ type: 'PLAY_CARD', buildPile: 1 });
    expect(transition?.completedBuildPileIndex).toBe(1);
    expect(transition?.completedCards).toEqual([...eleven, card(12)]);
    expect(transition?.animationCard).toEqual(card(12));
  });
});

describe('resolveSelectableCard', () => {
  const player = {
    ...initialGameState().players[0],
    discardPiles: [[card(3), card(4)], [], [], []],
    hand: [card(1), null, card(2), null, null],
    stockPile: [card(11), card(12)],
  };

  it('returns the hand card at the given slot', () => {
    expect(resolveSelectableCard(player, 'hand', 2)).toEqual(card(2));
  });

  it('returns null for an empty hand slot', () => {
    expect(resolveSelectableCard(player, 'hand', 1)).toBeNull();
  });

  it('returns the top of the stock pile, ignoring the index', () => {
    expect(resolveSelectableCard(player, 'stock', 0)).toEqual(card(12));
  });

  it('returns the top of the named discard pile', () => {
    expect(resolveSelectableCard(player, 'discard', 0, 0)).toEqual(card(4));
  });

  it('returns null for a discard selection with no pile index', () => {
    expect(resolveSelectableCard(player, 'discard', 0)).toBeNull();
  });

  it('returns undefined for an empty discard pile', () => {
    expect(resolveSelectableCard(player, 'discard', 0, 1)).toBeUndefined();
  });

  it('returns undefined for an out-of-range discard pile', () => {
    expect(resolveSelectableCard(player, 'discard', 0, 9)).toBeUndefined();
  });
});
