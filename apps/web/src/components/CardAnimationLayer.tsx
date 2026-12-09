import type React from 'react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatedCard } from '@/components/AnimatedCard';
import type { CardAnimationData } from '@/contexts/CardAnimationContext';
import { useCardAnimation } from '@/contexts/useCardAnimation.ts';

/**
 * A card-less animation (the Pioche's shuffle after a Remélange): nothing
 * flies, it only has to start after its delay — the board reads `hasStarted`
 * to play the shuffle — and leave the queue once its duration is over.
 *
 * Its delay is when the last Retrait card is due to land, but the cards are
 * late: each leaves on a timer of its own, and a hundred of them in the air
 * keep the page busy enough to hold those timers back. So the shuffle also
 * waits until no Retrait card is left in flight, and its duration counts from
 * the moment it is shown: timed from the start, a stall long enough to let
 * both timers go by at once took it away before it was ever drawn.
 *
 * Both are layout effects: started in the very commit that removes the last
 * Retrait card, the board shows the shuffle in that commit, and its end is
 * timed from it. Passive effects waited another render, longer on a busy
 * page, and the Pioche sat still that much longer. The unit tests cannot
 * tell the two apart (`act()` runs both before it returns).
 */
const TimedMarker: React.FC<{ animation: CardAnimationData }> = ({ animation }) => {
  const { activeAnimations, removeAnimation, markAnimationStarted } = useCardAnimation();
  const { id, initialDelay, duration, hasStarted } = animation;
  const [delayElapsed, setDelayElapsed] = useState(false);
  const retraitStillFlying = activeAnimations.some((other) => other.animationType === 'reshuffle');

  useEffect(() => {
    const timeout = setTimeout(() => setDelayElapsed(true), initialDelay);
    return () => clearTimeout(timeout);
    // The marker's timing is fixed for its lifetime (one mount per id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useLayoutEffect(() => {
    if (delayElapsed && !retraitStillFlying) markAnimationStarted(id);
  }, [delayElapsed, retraitStillFlying, id, markAnimationStarted]);

  useLayoutEffect(() => {
    if (!hasStarted) return;
    const timeout = setTimeout(() => removeAnimation(id), duration);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasStarted, id]);

  return null;
};

/**
 * CardAnimationLayer renders all active card animations as an overlay
 * This component should be placed at the root level of the app to ensure
 * animated cards can move freely across the entire screen
 */
export const CardAnimationLayer: React.FC = () => {
  const { activeAnimations } = useCardAnimation();

  return (
    <div className="card-animation-layer">
      {activeAnimations.map((animation) =>
        animation.animationType === 'shuffle' ? (
          <TimedMarker key={animation.id} animation={animation} />
        ) : (
          <AnimatedCard key={animation.id} animation={animation} />
        ),
      )}
    </div>
  );
};
