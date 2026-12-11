import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameReducer, initialGameState, type Card, type GameState } from '@skipbo/game-core';

import { MOVE_HINT_ATTRIBUTE } from '@/game/moveHint';
import { useMoveHint } from '@/hooks/useMoveHint';

const animation = vi.hoisted(() => ({ activeAnimations: [] as unknown[] }));

vi.mock('@/contexts/useCardAnimation', () => ({
  useCardAnimation: () => animation,
}));

const card = (value: number, isSkipBo = false): Card => ({ value, isSkipBo });

/** The local player to play, with a playable stock `1`: the hint is stock → build 0. */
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
    discardPiles: [[], [], [], []],
  };

  return state;
};

/**
 * Drives the hook like LocalGameScreen does: `selectCard` dispatches into a
 * small store and the hook re-renders with the new state.
 */
const mountHint = (initialState: GameState, { acceptSelection = true } = {}) => {
  let state = initialState;
  const selectCard = vi.fn((source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => {
    if (acceptSelection) {
      state = gameReducer(state, { type: 'SELECT_CARD', source, index, discardPileIndex });
    }
  });
  const getLatestGameState = () => state;

  const hook = renderHook(({ gameState }) => useMoveHint({ gameState, selectCard, getLatestGameState }), {
    initialProps: { gameState: state },
  });

  return {
    hook,
    selectCard,
    getState: () => state,
    rerender: (next: GameState) => {
      state = next;
      hook.rerender({ gameState: next });
    },
  };
};

beforeEach(() => {
  animation.activeAnimations = [];
  vi.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.removeAttribute(MOVE_HINT_ATTRIBUTE);
});

describe('useMoveHint', () => {
  it('selects the suggested card and lights its destination, without playing it', () => {
    const { hook, selectCard, getState, rerender } = mountHint(localTurn());

    expect(hook.result.current.canRequestHint).toBe(true);

    act(() => hook.result.current.requestHint());
    rerender(getState());

    expect(selectCard).toHaveBeenCalledWith('stock', 1, undefined);
    expect(getState().selectedCard).toMatchObject({ source: 'stock', index: 1 });
    expect(getState().buildPiles[0]).toEqual([]);
    expect(hook.result.current.activeHint?.target).toEqual({ kind: 'build', index: 0 });
    expect(hook.result.current.hintCount).toBe(1);
    expect(document.body.getAttribute(MOVE_HINT_ATTRIBUTE)).toBe('build-0');
  });

  it('clears the highlight as soon as the player picks another card', () => {
    const { hook, getState, rerender } = mountHint(localTurn());

    act(() => hook.result.current.requestHint());
    rerender(getState());
    rerender(gameReducer(getState(), { type: 'SELECT_CARD', source: 'hand', index: 0 }));

    expect(hook.result.current.activeHint).toBeNull();
    expect(document.body.hasAttribute(MOVE_HINT_ATTRIBUTE)).toBe(false);
  });

  it('clears the highlight once the player makes the move', () => {
    const { hook, getState, rerender } = mountHint(localTurn());

    act(() => hook.result.current.requestHint());
    rerender(getState());
    rerender(gameReducer(getState(), { type: 'PLAY_CARD', buildPile: 0 }));

    expect(hook.result.current.activeHint).toBeNull();
    expect(document.body.hasAttribute(MOVE_HINT_ATTRIBUTE)).toBe(false);
    // Spent hints still count.
    expect(hook.result.current.hintCount).toBe(1);
  });

  it('waits for the board to settle', () => {
    animation.activeAnimations = [{}];
    const { hook, selectCard } = mountHint(localTurn());

    expect(hook.result.current.canRequestHint).toBe(false);

    act(() => hook.result.current.requestHint());

    expect(selectCard).not.toHaveBeenCalled();
    expect(hook.result.current.hintCount).toBe(0);
  });

  it('is unavailable on the opponent turn', () => {
    const { hook, selectCard } = mountHint({ ...localTurn(), currentPlayerIndex: 1 });

    expect(hook.result.current.canRequestHint).toBe(false);
    act(() => hook.result.current.requestHint());
    expect(selectCard).not.toHaveBeenCalled();
  });

  it('gives up quietly when there is nothing to suggest', () => {
    const state = localTurn();
    state.players[0].stockPile = [card(9)];
    state.players[0].hand = [null, null, null, null, null];
    const { hook, selectCard } = mountHint(state);

    act(() => hook.result.current.requestHint());

    expect(selectCard).not.toHaveBeenCalled();
    expect(hook.result.current.hintCount).toBe(0);
  });

  it('does not count a hint whose selection the game refused', () => {
    const { hook, selectCard, getState, rerender } = mountHint(localTurn(), { acceptSelection: false });

    act(() => hook.result.current.requestHint());
    rerender(getState());

    expect(selectCard).toHaveBeenCalledTimes(1);
    expect(hook.result.current.activeHint).toBeNull();
    expect(hook.result.current.hintCount).toBe(0);
  });
});
