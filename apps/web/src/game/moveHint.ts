import type { GameState, SelectedCard } from '@skipbo/game-core';

import { suggestMove, type MoveSuggestion, type MoveSuggestionTarget } from '@/ai/suggestMove';
import { LOCAL_PLAYER_INDEX } from '@/game/pileIntents';

/**
 * Body attribute naming the hinted destination (`build-2`, `discard-0`). CSS
 * lights the matching pile from it, the way `data-drag-active` lights drop
 * targets — no pile component needs to know a hint exists, and no child is
 * added to a pile container.
 */
export const MOVE_HINT_ATTRIBUTE = 'data-move-hint';

/** A suggestion, pinned to the board it was computed for. */
export interface MoveHint extends MoveSuggestion {
  boardKey: string;
}

/**
 * Identifies the local board position a hint was computed for. Any play,
 * discard, draw or turn change alters it, which retires the hint; a selection
 * alone does not.
 */
export const getBoardKey = (gameState: GameState): string => {
  const player = gameState.players[LOCAL_PLAYER_INDEX];

  return JSON.stringify([
    gameState.currentPlayerIndex,
    gameState.buildPiles.map((pile) => pile.length),
    player.stockPile.length,
    player.hand.map((card) => (card ? (card.isSkipBo ? 'S' : card.value) : null)),
    player.discardPiles.map((pile) => pile.length),
  ]);
};

/** Whether the local player may ask for a hint right now. */
export const canRequestMoveHint = (gameState: GameState, isBoardSettled: boolean): boolean => {
  const player = gameState.players[LOCAL_PLAYER_INDEX];

  return (
    isBoardSettled &&
    !gameState.gameIsOver &&
    gameState.currentPlayerIndex === LOCAL_PLAYER_INDEX &&
    player !== undefined &&
    !player.isAI
  );
};

/** The hint for the local player's current turn, or `null` if there is none. */
export const createMoveHint = (gameState: GameState): MoveHint | null => {
  if (!canRequestMoveHint(gameState, true)) {
    return null;
  }

  const suggestion = suggestMove(gameState);

  return suggestion ? { ...suggestion, boardKey: getBoardKey(gameState) } : null;
};

/** Whether `selectedCard` is the card the hint picked up. */
export const isHintedSelection = (hint: MoveSuggestion, selectedCard: SelectedCard | null): boolean =>
  selectedCard !== null &&
  selectedCard.source === hint.source &&
  selectedCard.index === hint.index &&
  (hint.source !== 'discard' || selectedCard.discardPileIndex === hint.discardPileIndex);

/**
 * A hint shows only while the player is still holding the hinted card on the
 * board it was computed for. Derived rather than cleared by an effect: playing,
 * discarding, picking another card or the turn passing all retire it on the
 * very render they happen.
 */
export const isMoveHintCurrent = (hint: MoveHint, gameState: GameState): boolean =>
  canRequestMoveHint(gameState, true) &&
  hint.boardKey === getBoardKey(gameState) &&
  isHintedSelection(hint, gameState.selectedCard);

export const getMoveHintAttributeValue = (target: MoveSuggestionTarget): string => `${target.kind}-${target.index}`;
