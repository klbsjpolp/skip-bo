import type { GameState } from '@skipbo/game-core';
import { useLayoutEffect, useState } from 'react';

import { LOCAL_PLAYER_INDEX } from '@/game/pileIntents';
import { animateBoardTurn } from '@/services/handoffAnimationService';

/**
 * Plays the areas' flight when a pass-and-play board turns to another player,
 * and tells whether it is still turning. Seats are followed by name, which a
 * pass-and-play seat keeps wherever it is drawn (`nameLocalSeats`); the local
 * seat of any other game never changes.
 */
export function useBoardTurn({ players }: GameState): boolean {
  const viewer = players[LOCAL_PLAYER_INDEX].name;
  const [settledViewer, setSettledViewer] = useState(viewer);
  const isTurning = viewer !== settledViewer;
  const shift = isTurning ? players.findIndex((player) => player.name === settledViewer) : 0;
  const seatCount = players.length;

  useLayoutEffect(() => {
    if (!isTurning) return;

    let isCurrent = true;
    // -1: the previous viewer is not at this table (a new game), nothing to fly.
    const turn = shift > 0 ? animateBoardTurn(shift, seatCount) : null;
    void Promise.resolve(turn?.finished).then(() => {
      if (isCurrent) setSettledViewer(viewer);
    });
    return () => {
      isCurrent = false;
      turn?.cancel();
    };
  }, [isTurning, shift, seatCount, viewer]);

  return isTurning;
}
