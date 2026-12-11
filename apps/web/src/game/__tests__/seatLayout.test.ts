import { describe, expect, it } from 'vitest';

import { initialGameState, type GameState, type Player } from '@skipbo/game-core';

import {
  countHandCards,
  getRemoteSeatIndices,
  getSeatName,
  getSeatState,
  isLocalHandFolded,
  isMultiSeatTable,
} from '@/game/seatLayout';

const player = (overrides: Partial<Player> = {}): Player => ({
  isAI: true,
  stockPile: [],
  hand: [null, null, null, null, null],
  discardPiles: [[], [], [], []],
  ...overrides,
});

const stateFor = (playerCount: number, overrides: Partial<GameState> = {}): GameState => ({
  ...initialGameState({ playerCount }),
  ...overrides,
});

describe('isMultiSeatTable', () => {
  it('keeps heads-up tables on the two-area board', () => {
    expect(isMultiSeatTable(2)).toBe(false);
  });

  it('switches 3 and 4 seats to compact summaries', () => {
    expect(isMultiSeatTable(3)).toBe(true);
    expect(isMultiSeatTable(4)).toBe(true);
  });
});

describe('getRemoteSeatIndices', () => {
  it('lists every seat but the local one, in turn order', () => {
    expect(getRemoteSeatIndices(2)).toEqual([1]);
    expect(getRemoteSeatIndices(3)).toEqual([1, 2]);
    expect(getRemoteSeatIndices(4)).toEqual([1, 2, 3]);
  });

  it('has no remote seat on an empty or single-seat table', () => {
    expect(getRemoteSeatIndices(1)).toEqual([]);
    expect(getRemoteSeatIndices(0)).toEqual([]);
  });
});

describe('getSeatName', () => {
  it('uses the name an online view carries, trimmed', () => {
    const players = [player({ isAI: false, name: 'Alice' }), player({ isAI: false, name: '  Bob ' })];
    expect(getSeatName(players, 1)).toBe('Bob');
  });

  it('calls a lone local AI "IA" and the human "Vous"', () => {
    const players = [player({ isAI: false }), player()];
    expect(getSeatName(players, 0)).toBe('Vous');
    expect(getSeatName(players, 1)).toBe('IA');
  });

  it('numbers AI seats by seat once there are several', () => {
    const players = [player({ isAI: false }), player(), player(), player()];
    expect([1, 2, 3].map((index) => getSeatName(players, index))).toEqual(['IA 1', 'IA 2', 'IA 3']);
  });

  it('falls back on a blank name', () => {
    const players = [player({ isAI: false }), player({ name: '   ' }), player()];
    expect(getSeatName(players, 1)).toBe('IA 1');
  });

  it('treats a missing seat as the human fallback rather than throwing', () => {
    expect(getSeatName([], 2)).toBe('Vous');
  });
});

describe('countHandCards', () => {
  it('counts the cards, not the null holes', () => {
    const card = { value: 3, isSkipBo: false };
    expect(countHandCards(player({ hand: [card, null, card, null, card] }))).toBe(3);
    expect(countHandCards(player())).toBe(0);
  });
});

describe('getSeatState', () => {
  it('marks the seat whose turn it is', () => {
    const state = stateFor(4, { currentPlayerIndex: 2 });
    expect([0, 1, 2, 3].map((index) => getSeatState(state, index))).toEqual(['idle', 'idle', 'active', 'idle']);
  });

  it('marks the winner and nobody as active once the game is won', () => {
    const state = stateFor(3, { currentPlayerIndex: 1, winnerIndex: 2, gameIsOver: true });
    expect([0, 1, 2].map((index) => getSeatState(state, index))).toEqual(['idle', 'idle', 'winner']);
  });
});

describe('isLocalHandFolded', () => {
  it('folds the hand only when asked, while another seat plays', () => {
    expect(isLocalHandFolded(true, stateFor(3, { currentPlayerIndex: 1 }))).toBe(true);
    expect(isLocalHandFolded(false, stateFor(3, { currentPlayerIndex: 1 }))).toBe(false);
  });

  it('never hides the hand on the local turn or once the game is over', () => {
    expect(isLocalHandFolded(true, stateFor(3, { currentPlayerIndex: 0 }))).toBe(false);
    expect(isLocalHandFolded(true, stateFor(3, { currentPlayerIndex: 2, gameIsOver: true, winnerIndex: 2 }))).toBe(
      false,
    );
  });
});
