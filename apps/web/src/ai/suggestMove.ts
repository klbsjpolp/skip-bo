import type { GameState } from '@skipbo/game-core';

import { getAIProfile } from './aiConfig';
import { chooseMove } from './computeBestMove';

export type MoveSuggestionTarget = { kind: 'build'; index: number } | { kind: 'discard'; index: number };

/** The card to pick up and where the AI would put it. */
export interface MoveSuggestion {
  source: 'hand' | 'stock' | 'discard';
  index: number;
  discardPileIndex?: number;
  target: MoveSuggestionTarget;
}

/** The hint always advises at full strength, whatever the opponents play at. */
const HINT_PROFILE = getAIProfile('hard');

/**
 * The move the AI would make in the current player's seat — the « Indice » hint.
 *
 * Pure and synchronous: no artificial delay, no dispatch. It evaluates whoever's
 * turn it is, human or not, from a selection-free copy of the state, so a card
 * the player is already holding does not bias the advice. Returns `null` when
 * there is nothing to suggest (game over, or no legal selection).
 */
export const suggestMove = (gameState: GameState): MoveSuggestion | null => {
  if (gameState.gameIsOver) {
    return null;
  }

  const action = chooseMove({ ...gameState, selectedCard: null }, HINT_PROFILE);

  if (action.type !== 'SELECT_CARD') {
    return null;
  }

  const target: MoveSuggestionTarget | null =
    action.plannedBuildPileIndex !== undefined
      ? { kind: 'build', index: action.plannedBuildPileIndex }
      : action.plannedDiscardPileIndex !== undefined
        ? { kind: 'discard', index: action.plannedDiscardPileIndex }
        : null;

  if (!target) {
    return null;
  }

  return {
    source: action.source,
    index: action.index,
    ...(action.discardPileIndex !== undefined ? { discardPileIndex: action.discardPileIndex } : {}),
    target,
  };
};
