import { useLayoutEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import { animateHandTurn } from '@/services/handoffAnimationService';

/**
 * Whether the hand lies face down. Covering it turns the cards over: they stay
 * face up until they are edge-on. Uncovering, or mounting covered, is immediate.
 *
 * Only the player whose faces were showing sees them turn: a covered hand that
 * becomes someone else's is face down at once, however late the turn-over runs.
 */
export function useHandTurnDown(isCovered: boolean, owner: string, handRef: RefObject<HTMLElement | null>): boolean {
  const [faceUpOwner, setFaceUpOwner] = useState<string | null>(isCovered ? null : owner);
  if (!isCovered && faceUpOwner !== owner) setFaceUpOwner(owner);
  const isTurning = isCovered && faceUpOwner === owner;

  useLayoutEffect(() => {
    if (!isTurning) return;

    let isCurrent = true;
    const away = animateHandTurn(handRef.current, 'away');
    void away.finished.then(() => {
      if (!isCurrent) return;
      // Commit the backs before the second half, so no frame shows them flat.
      flushSync(() => setFaceUpOwner(null));
      animateHandTurn(handRef.current, 'back');
    });
    return () => {
      isCurrent = false;
      away.cancel();
    };
  }, [isTurning, handRef]);

  return isCovered && !isTurning;
}
