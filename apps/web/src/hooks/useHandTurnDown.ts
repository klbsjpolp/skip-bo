import { useLayoutEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import { animateHandTurn } from '@/services/handoffAnimationService';

/**
 * Whether the hand lies face down. Covering it turns the cards over: they stay
 * face up until they are edge-on. Uncovering, or mounting covered, is immediate.
 */
export function useHandTurnDown(isCovered: boolean, handRef: RefObject<HTMLElement | null>): boolean {
  const [isDown, setIsDown] = useState(isCovered);
  if (!isCovered && isDown) setIsDown(false);

  useLayoutEffect(() => {
    if (!isCovered || isDown) return;

    let isCurrent = true;
    const away = animateHandTurn(handRef.current, 'away');
    void away.finished.then(() => {
      if (!isCurrent) return;
      // Commit the backs before the second half, so no frame shows them flat.
      flushSync(() => setIsDown(true));
      animateHandTurn(handRef.current, 'back');
    });
    return () => {
      isCurrent = false;
      away.cancel();
    };
  }, [isCovered, isDown, handRef]);

  return isCovered && isDown;
}
