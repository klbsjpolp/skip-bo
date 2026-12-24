import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameState } from '@skipbo/game-core';

import { useCardAnimation } from '@/contexts/useCardAnimation';
import {
  MOVE_HINT_ATTRIBUTE,
  canRequestMoveHint,
  createMoveHint,
  getMoveHintAttributeValue,
  isHintedSelection,
  isMoveHintCurrent,
  type MoveHint,
} from '@/game/moveHint';

export interface UseMoveHintOptions {
  gameState: GameState;
  selectCard: (source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => void;
  /**
   * The machine's state right after a dispatch, before React re-renders. Used
   * to tell whether the hinted selection was accepted; without it, the hint is
   * assumed to have been.
   */
  getLatestGameState?: () => GameState;
  /** The hand lies face down (pass-and-play): a hint would give a card away. */
  isHandHidden?: boolean;
}

export interface MoveHintControls {
  /** The hint on display, or `null`. */
  activeHint: MoveHint | null;
  /** The local player's turn, with the board settled. */
  canRequestHint: boolean;
  /** Hints given since the game started. */
  hintCount: number;
  requestHint: () => void;
}

/**
 * The « Indice » button's behaviour for a local game. Asking for a hint selects
 * the suggested card through the ordinary selection path and lights its
 * destination; it never plays or discards — the player still does.
 */
export function useMoveHint({
  gameState,
  selectCard,
  getLatestGameState,
  isHandHidden = false,
}: UseMoveHintOptions): MoveHintControls {
  const { activeAnimations } = useCardAnimation();
  const [hint, setHint] = useState<MoveHint | null>(null);
  const [hintCount, setHintCount] = useState(0);

  const canRequestHint = !isHandHidden && canRequestMoveHint(gameState, activeAnimations.length === 0);
  const activeHint = hint && isMoveHintCurrent(hint, gameState) ? hint : null;
  const attributeValue = activeHint ? getMoveHintAttributeValue(activeHint.target) : null;

  // The keyboard layer calls this from a listener bound once, so it reads the
  // live board through a ref rather than closing over a stale one.
  const latest = useRef({ gameState, canRequestHint, selectCard, getLatestGameState });

  useEffect(() => {
    latest.current = { gameState, canRequestHint, selectCard, getLatestGameState };
  });

  const requestHint = useCallback(() => {
    const current = latest.current;

    if (!current.canRequestHint) {
      return;
    }

    const nextHint = createMoveHint(current.gameState);

    if (!nextHint) {
      return;
    }

    current.selectCard(nextHint.source, nextHint.index, nextHint.discardPileIndex);

    const stateAfterSelection = current.getLatestGameState?.();
    if (stateAfterSelection && !isHintedSelection(nextHint, stateAfterSelection.selectedCard)) {
      return;
    }

    setHint(nextHint);
    setHintCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!attributeValue) {
      return undefined;
    }

    document.body.setAttribute(MOVE_HINT_ATTRIBUTE, attributeValue);
    return () => document.body.removeAttribute(MOVE_HINT_ATTRIBUTE);
  }, [attributeValue]);

  return { activeHint, canRequestHint, hintCount, requestHint };
}
