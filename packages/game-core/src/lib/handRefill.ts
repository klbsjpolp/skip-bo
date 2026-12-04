import type { Card, GameState, Player } from '../types/index.js';
import { getCompletedBuildPileCards } from './retreatPile.js';
import { shuffleInPlace } from './shuffle.js';

/**
 * A Remélange the refill triggers: the Retrait is poured into the Pioche and
 * shuffled once the Pioche runs out mid-draw.
 */
export interface HandRefillReshuffle {
  /** How many draws come out of the Pioche before the Remélange happens. */
  drawIndex: number;
  /** The Retrait as it stands when it is poured back, bottom card first. */
  cards: Card[];
}

/**
 * Where a refill lands and whether it reshuffles — never *which* cards: the
 * reducer shuffles with its own randomness, so the dealt cards are read from
 * its result (`readDrawnCards`). See decision D-008.
 */
export interface HandRefillAnimationPlan {
  /** Hand slots the refill fills, in draw order. */
  handIndices: number[];
  /** The Remélange this refill triggers, or null when the Pioche suffices. */
  reshuffle: HandRefillReshuffle | null;
}

export const planHandRefill = (
  hand: readonly (Card | null)[],
  deck: readonly Card[],
  completedBuildPiles: readonly Card[],
): HandRefillAnimationPlan => {
  const emptySlots = hand.flatMap((card, index) => (card === null ? [index] : []));
  const drawCount = Math.min(emptySlots.length, deck.length + completedBuildPiles.length);

  if (drawCount === 0) {
    return { handIndices: [], reshuffle: null };
  }

  // refillHand fills empty slots left to right, first from the Pioche, then —
  // after the Remélange — again from the left, so the slots are simply the
  // first `drawCount` empty ones.
  const reshuffle =
    drawCount > deck.length && completedBuildPiles.length > 0
      ? { drawIndex: deck.length, cards: completedBuildPiles.map((card) => ({ ...card })) }
      : null;

  return { handIndices: emptySlots.slice(0, drawCount), reshuffle };
};

/** The cards the reducer dealt into `handIndices`, read from the post-refill hand. */
export const readDrawnCards = (hand: readonly (Card | null)[], handIndices: readonly number[]): Card[] =>
  handIndices.flatMap((handIndex) => {
    const card = hand[handIndex];
    return card ? [{ ...card }] : [];
  });

/**
 * True when playing the currently selected card would leave the active
 * player's hand empty (which triggers an immediate refill in the reducer).
 * Only hand cards can empty the hand; stock/discard selections return false.
 */
export const willPlayCardEmptyHand = (state: GameState): boolean => {
  if (!state.selectedCard || state.selectedCard.source !== 'hand') {
    return false;
  }

  const player = state.players[state.currentPlayerIndex];
  const handAfterPlay = [...player.hand];
  handAfterPlay[state.selectedCard.index] = null;

  return handAfterPlay.every((card) => card === null);
};

/**
 * Refill plan for the hand as it will look after the currently selected hand
 * card has been played on `buildPile`. Callers use it to animate the
 * empty-hand refill that the reducer performs inside PLAY_CARD; it is only
 * meaningful when `willPlayCardEmptyHand(state)` is true. A pile this very play
 * completes joins the Retrait before the refill, so it is part of any
 * Remélange. Returns an empty plan when the selection is not a hand card.
 */
export const planPostPlayRefill = (state: GameState, buildPile: number): HandRefillAnimationPlan => {
  const selectedCard = state.selectedCard;
  if (!selectedCard || selectedCard.source !== 'hand') {
    return { handIndices: [], reshuffle: null };
  }

  const player = state.players[state.currentPlayerIndex];
  const handAfterPlay = [...player.hand];
  handAfterPlay[selectedCard.index] = null;
  const completedByPlay = getCompletedBuildPileCards(state, buildPile) ?? [];

  return planHandRefill(handAfterPlay, state.deck, [...state.completedBuildPiles, ...completedByPlay]);
};

/**
 * Fill `player.hand`'s `null` slots from `draft.deck`, reshuffling
 * `draft.completedBuildPiles` back into the deck if more cards are needed.
 * Mutates the Immer draft in place. `requestedCount` defaults to filling all
 * empty slots (bounded by what's available).
 */
export const refillHand = (draft: GameState, player: Player, requestedCount?: number): void => {
  const emptySlots = player.hand.filter((card) => card === null).length;
  let remainingToDraw = requestedCount ?? Math.min(emptySlots, draft.deck.length + draft.completedBuildPiles.length);

  if (remainingToDraw === 0) {
    return;
  }

  for (let i = 0; i < player.hand.length && remainingToDraw > 0; i++) {
    if (player.hand[i] === null && draft.deck.length > 0) {
      player.hand[i] = draft.deck.shift()!;
      remainingToDraw--;
    }
  }

  if (remainingToDraw > 0 && draft.completedBuildPiles.length > 0) {
    draft.deck.push(...draft.completedBuildPiles);
    draft.completedBuildPiles = [];
    shuffleInPlace(draft.deck);

    for (let i = 0; i < player.hand.length && remainingToDraw > 0 && draft.deck.length > 0; i++) {
      if (player.hand[i] === null) {
        player.hand[i] = draft.deck.shift()!;
        remainingToDraw--;
      }
    }
  }
};
