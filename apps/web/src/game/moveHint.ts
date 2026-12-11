import type { Card, GameState, SelectedCard } from '@skipbo/game-core';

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
  /** The hint in words, for screen readers: the lit pile is only visual. */
  description: string;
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

const SOURCE_NAMES: Record<MoveSuggestion['source'], string> = {
  hand: 'votre main',
  stock: 'votre talon',
  discard: 'votre défausse',
};

const getSuggestedCard = (suggestion: MoveSuggestion, gameState: GameState): Card | null => {
  const player = gameState.players[LOCAL_PLAYER_INDEX];

  switch (suggestion.source) {
    case 'hand':
      return player.hand[suggestion.index] ?? null;
    // As SELECT_CARD reads them: the stock and a discard pile give their top card.
    case 'stock':
      return player.stockPile.at(-1) ?? null;
    case 'discard':
      return suggestion.discardPileIndex === undefined
        ? null
        : (player.discardPiles[suggestion.discardPileIndex]?.at(-1) ?? null);
  }
};

/**
 * The hint as a sentence, named the way the board labels its piles:
 * « Indice : jouez le 5 de votre main sur la pile de construction 2. »
 */
export const describeMoveSuggestion = (suggestion: MoveSuggestion, gameState: GameState): string => {
  const card = getSuggestedCard(suggestion, gameState);
  const cardName = !card ? 'la carte' : card.isSkipBo ? 'le Skip-Bo' : `le ${card.value}`;
  const source =
    suggestion.source === 'discard' && suggestion.discardPileIndex !== undefined
      ? `${SOURCE_NAMES.discard} ${suggestion.discardPileIndex + 1}`
      : SOURCE_NAMES[suggestion.source];
  const { kind, index } = suggestion.target;
  const action =
    kind === 'build'
      ? `jouez ${cardName} de ${source} sur la pile de construction ${index + 1}`
      : `défaussez ${cardName} de ${source} sur la défausse ${index + 1}`;

  return `Indice : ${action}.`;
};

/** The hint for the local player's current turn, or `null` if there is none. */
export const createMoveHint = (gameState: GameState): MoveHint | null => {
  if (!canRequestMoveHint(gameState, true)) {
    return null;
  }

  const suggestion = suggestMove(gameState);

  return suggestion
    ? { ...suggestion, boardKey: getBoardKey(gameState), description: describeMoveSuggestion(suggestion, gameState) }
    : null;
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
