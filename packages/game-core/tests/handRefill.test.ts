import { describe, expect, it } from 'vitest';

import {
  planHandRefill,
  planPostPlayRefill,
  readDrawnCards,
  refillHand,
  willPlayCardEmptyHand,
} from '../src/lib/handRefill.js';
import { initialGameState } from '../src/state/initialGameState.js';
import { produce } from 'immer';

describe('planHandRefill', () => {
  it('fills empty slots from the deck in hand order', () => {
    const hand = [{ value: 1, isSkipBo: false }, null, { value: 3, isSkipBo: false }, null, null];
    const deck = [
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
      { value: 6, isSkipBo: false },
    ];

    const result = planHandRefill(hand, deck, []);

    expect(result.handIndices).toEqual([1, 3, 4]);
    expect(result.reshuffle).toBeNull();
  });

  it('plans a Remélange of the whole Retrait once the deck is exhausted', () => {
    const hand = [null, null, null, null, null];
    const deck = [
      { value: 1, isSkipBo: false },
      { value: 2, isSkipBo: false },
    ];
    const completedBuildPiles = [
      { value: 9, isSkipBo: false },
      { value: 10, isSkipBo: false },
      { value: 11, isSkipBo: false },
    ];

    const result = planHandRefill(hand, deck, completedBuildPiles);

    expect(result.handIndices).toEqual([0, 1, 2, 3, 4]);
    expect(result.reshuffle).toEqual({ drawIndex: 2, cards: completedBuildPiles });
  });

  it('plans no Remélange when the deck covers the draw exactly', () => {
    const hand = [null, null, { value: 3, isSkipBo: false }];
    const deck = [
      { value: 1, isSkipBo: false },
      { value: 2, isSkipBo: false },
    ];

    expect(planHandRefill(hand, deck, [{ value: 9, isSkipBo: false }]).reshuffle).toBeNull();
  });

  it('matches the slots refillHand actually fills across a Remélange', () => {
    const state = initialGameState();
    state.players[0].hand = [null, { value: 8, isSkipBo: false }, null, null, null];
    state.deck = [{ value: 1, isSkipBo: false }];
    state.completedBuildPiles = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, isSkipBo: false }));

    const plan = planHandRefill(state.players[0].hand, state.deck, state.completedBuildPiles);
    const next = produce(state, (draft) => {
      refillHand(draft, draft.players[0]);
    });

    expect(plan.handIndices).toEqual([0, 2, 3, 4]);
    expect(plan.reshuffle?.drawIndex).toBe(1);
    expect(readDrawnCards(next.players[0].hand, plan.handIndices)).toHaveLength(4);
    expect(readDrawnCards(next.players[0].hand, plan.handIndices)[0]).toEqual({ value: 1, isSkipBo: false });
    expect(next.completedBuildPiles).toEqual([]);
    expect(next.deck).toHaveLength(9);
  });

  it('returns no refill when there are no empty slots', () => {
    const hand = [
      { value: 1, isSkipBo: false },
      { value: 2, isSkipBo: false },
      { value: 3, isSkipBo: false },
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
    ];

    const result = planHandRefill(hand, [{ value: 6, isSkipBo: false }], []);

    expect(result).toEqual({ handIndices: [], reshuffle: null });
  });
});

describe('readDrawnCards', () => {
  it('reads the dealt cards at the planned slots, in plan order', () => {
    const hand = [{ value: 4, isSkipBo: false }, null, { value: 6, isSkipBo: true }];

    expect(readDrawnCards(hand, [2, 0])).toEqual([
      { value: 6, isSkipBo: true },
      { value: 4, isSkipBo: false },
    ]);
    expect(readDrawnCards(hand, [1])).toEqual([]);
  });
});

describe('planPostPlayRefill', () => {
  it('plans the refill for the hand as it will look after the selected hand card is played', () => {
    const state = initialGameState();
    state.players[0].hand = [{ value: 7, isSkipBo: false }, null, null, null, null];
    state.deck = [
      { value: 1, isSkipBo: false },
      { value: 2, isSkipBo: false },
      { value: 3, isSkipBo: false },
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
      { value: 6, isSkipBo: false },
    ];
    state.completedBuildPiles = [];
    state.selectedCard = { card: { value: 7, isSkipBo: false }, source: 'hand', index: 0 };

    const result = planPostPlayRefill(state, 0);

    // All five slots refill, including the slot being vacated by the play.
    expect(result.handIndices).toEqual([0, 1, 2, 3, 4]);
    expect(result.reshuffle).toBeNull();
  });

  it('includes the pile this play completes in the Remélange', () => {
    const state = initialGameState();
    const eleven = Array.from({ length: 11 }, (_, i) => ({ value: i + 1, isSkipBo: false }));
    state.buildPiles[2] = eleven;
    state.players[0].hand = [{ value: 12, isSkipBo: false }, null, null, null, null];
    state.deck = [{ value: 5, isSkipBo: false }];
    state.completedBuildPiles = [{ value: 3, isSkipBo: true }];
    state.selectedCard = { card: { value: 12, isSkipBo: false }, source: 'hand', index: 0 };

    const result = planPostPlayRefill(state, 2);

    expect(result.reshuffle).toEqual({
      drawIndex: 1,
      cards: [{ value: 3, isSkipBo: true }, ...eleven, { value: 12, isSkipBo: false }],
    });
  });

  it('returns an empty plan when the selection is not a hand card', () => {
    const state = initialGameState();
    state.selectedCard = { card: { value: 1, isSkipBo: false }, source: 'stock', index: 0 };

    expect(planPostPlayRefill(state, 0)).toEqual({ handIndices: [], reshuffle: null });
    state.selectedCard = null;
    expect(planPostPlayRefill(state, 0)).toEqual({ handIndices: [], reshuffle: null });
  });
});

describe('willPlayCardEmptyHand', () => {
  it('detects when playing the selected hand card empties the hand', () => {
    const state = initialGameState();
    state.players[0].hand = [{ value: 3, isSkipBo: false }, null, null, null, null];
    state.selectedCard = { card: { value: 3, isSkipBo: false }, source: 'hand', index: 0 };

    expect(willPlayCardEmptyHand(state)).toBe(true);
  });

  it('does not report an emptying play for fuller hands or non-hand sources', () => {
    const state = initialGameState();
    state.players[0].hand = [{ value: 3, isSkipBo: false }, { value: 4, isSkipBo: false }, null, null, null];
    state.selectedCard = { card: { value: 3, isSkipBo: false }, source: 'hand', index: 0 };
    expect(willPlayCardEmptyHand(state)).toBe(false);

    state.players[0].hand = [{ value: 3, isSkipBo: false }, null, null, null, null];
    state.selectedCard = { card: { value: 9, isSkipBo: false }, source: 'stock', index: 0 };
    expect(willPlayCardEmptyHand(state)).toBe(false);

    state.selectedCard = null;
    expect(willPlayCardEmptyHand(state)).toBe(false);
  });
});
