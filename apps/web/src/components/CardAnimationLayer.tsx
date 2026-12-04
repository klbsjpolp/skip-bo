import React, { useEffect } from 'react';
import { AnimatedCard } from '@/components/AnimatedCard';
import type { CardAnimationData } from '@/contexts/CardAnimationContext';
import { useCardAnimation } from '@/contexts/useCardAnimation.ts';

/**
 * A card-less animation (the Pioche's shuffle after a Remélange): nothing
 * flies, it only has to start after its delay — the board reads `hasStarted`
 * to play the shuffle — and leave the queue once its duration is over.
 */
const TimedMarker: React.FC<{ animation: CardAnimationData }> = ({ animation }) => {
  const { removeAnimation, markAnimationStarted } = useCardAnimation();
  const { id, initialDelay, duration } = animation;

  useEffect(() => {
    const startTimeout = setTimeout(() => markAnimationStarted(id), initialDelay);
    const endTimeout = setTimeout(() => removeAnimation(id), initialDelay + duration);
    return () => {
      clearTimeout(startTimeout);
      clearTimeout(endTimeout);
    };
    // The marker's timing is fixed for its lifetime (one mount per id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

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
