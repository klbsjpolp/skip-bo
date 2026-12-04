import { render } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CardAnimationLayer } from '@/components/CardAnimationLayer';
import { CardAnimationProvider, type AnimationContextType } from '@/contexts/CardAnimationContext';
import { useCardAnimation } from '@/contexts/useCardAnimation';

let context: AnimationContextType | null = null;
const CaptureContext = () => {
  context = useCardAnimation();
  return null;
};

describe('CardAnimationLayer', () => {
  afterEach(() => {
    vi.useRealTimers();
    context = null;
  });

  it('renders no card for a shuffle marker, starts it after its delay and drops it after its duration', async () => {
    vi.useFakeTimers();
    const { container } = render(
      <CardAnimationProvider>
        <CaptureContext />
        <CardAnimationLayer />
      </CardAnimationProvider>,
    );

    let settled = false;
    act(() => {
      context!.startAnimation({
        card: { value: 0, isSkipBo: false },
        startPosition: { x: 0, y: 0 },
        endPosition: { x: 0, y: 0 },
        animationType: 'shuffle',
        sourceRevealed: false,
        targetRevealed: false,
        initialDelay: 100,
        duration: 250,
        sourceInfo: { playerIndex: -1, source: 'deck', index: -1 },
      });
      void context!.waitForAnimations().then(() => {
        settled = true;
      });
    });

    expect(container.querySelector('.animated-card')).toBeNull();
    expect(context!.activeAnimations[0].hasStarted).toBeFalsy();

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(context!.activeAnimations[0].hasStarted).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(250);
    });
    expect(context!.activeAnimations).toHaveLength(0);
    expect(settled).toBe(true);
  });
});
