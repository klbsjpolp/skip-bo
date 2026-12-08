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

  describe('a Remélange', () => {
    const shuffle = (initialDelay: number) =>
      context!.startAnimation({
        card: { value: 0, isSkipBo: false },
        startPosition: { x: 0, y: 0 },
        endPosition: { x: 0, y: 0 },
        animationType: 'shuffle',
        sourceRevealed: false,
        targetRevealed: false,
        initialDelay,
        duration: 250,
        sourceInfo: { playerIndex: -1, source: 'deck', index: -1 },
      });
    /** A Retrait card flying back to the Pioche, face up turning face down (no WAAPI here: it lands on a timer). */
    const retraitCard = (initialDelay: number) =>
      context!.startAnimation({
        card: { value: 12, isSkipBo: false },
        startPosition: { x: 600, y: 300 },
        endPosition: { x: 100, y: 300 },
        animationType: 'reshuffle',
        sourceRevealed: true,
        targetRevealed: false,
        initialDelay,
        duration: 300,
        startAngleDeg: -2.5,
        endAngleDeg: 0,
        sourceInfo: { playerIndex: -1, source: 'retreat', index: 0 },
      });
    /**
     * A card dealt from the reshuffled Pioche, `afterReshuffleDelay` after the
     * first one dealt from it (its place in the refill's stagger).
     */
    const drawAfterReshuffle = (initialDelay: number, afterReshuffleDelay = 0, slot = 4) =>
      context!.startAnimation({
        card: { value: 5, isSkipBo: false },
        startPosition: { x: 100, y: 300 },
        endPosition: { x: 300, y: 700 },
        animationType: 'draw',
        sourceRevealed: false,
        targetRevealed: true,
        initialDelay,
        duration: 500,
        afterReshuffle: true,
        afterReshuffleDelay,
        sourceInfo: { playerIndex: 0, source: 'deck', index: slot },
      });
    const shuffleOf = () => context!.activeAnimations.find((animation) => animation.animationType === 'shuffle');
    /**
     * Lets `ms` milliseconds go by one at a time, so that React renders right
     * after each timer, as a browser would. One `act` around a long advance
     * renders only at its end: that is a page too busy to render, which one
     * test below wants on purpose.
     */
    const wait = (ms: number) => {
      for (let elapsed = 0; elapsed < ms; elapsed++) {
        act(() => {
          vi.advanceTimersByTime(1);
        });
      }
    };

    /**
     * Lets `ms` milliseconds go by one at a time, like `wait`, and returns
     * when each of the given animations started, counted from now.
     */
    const startTimesOf = (ids: string[], ms: number) => {
      const startedAt = new Map<string, number>();
      for (let now = 1; now <= ms; now++) {
        act(() => {
          vi.advanceTimersByTime(1);
        });
        for (const id of ids) {
          const started = context!.activeAnimations.find((animation) => animation.id === id)?.hasStarted;
          if (started && !startedAt.has(id)) startedAt.set(id, now);
        }
      }
      return ids.map((id) => startedAt.get(id));
    };

    const renderLayer = () =>
      render(
        <CardAnimationProvider>
          <CaptureContext />
          <CardAnimationLayer />
        </CardAnimationProvider>,
      );

    it('flies the Retrait card as a slab and never renders one for the shuffle', () => {
      vi.useFakeTimers();
      const { container } = renderLayer();

      act(() => {
        retraitCard(0);
        shuffle(300);
      });

      // One card in the air, turning over: two faces and the side of a slab.
      expect(container.querySelectorAll('.animated-card')).toHaveLength(1);
      expect(container.querySelectorAll('.animated-card-face')).toHaveLength(2);
      expect(container.querySelectorAll('.animated-card-edge').length).toBeGreaterThan(0);
      expect(container.querySelector('.card.animation-reshuffle')).not.toBeNull();

      // Once it has landed, the shuffle plays with nothing in the layer at all.
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(shuffleOf()?.hasStarted).toBe(true);
      expect(
        container.querySelectorAll(
          '.animated-card, .animated-card-face, .animated-card-edge, .animated-card-shadow, .animated-card-edge-window',
        ),
      ).toHaveLength(0);
      expect(container.querySelector('.card-animation-layer')?.childElementCount).toBe(0);
    });

    it('waits for the last Retrait card to land before it shuffles, however late that card is', () => {
      vi.useFakeTimers();
      renderLayer();

      // The shuffle is due at 300ms, when the card should have landed. The
      // card leaves 200ms late, so it lands at 500ms.
      act(() => {
        retraitCard(200);
        shuffle(300);
      });

      wait(499);
      expect(shuffleOf()?.hasStarted).toBeFalsy();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(context!.activeAnimations.some((animation) => animation.animationType === 'reshuffle')).toBe(false);
      expect(shuffleOf()?.hasStarted).toBe(true);

      // Its 250ms count from then, not from when it was due.
      wait(249);
      expect(shuffleOf()?.hasStarted).toBe(true);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(shuffleOf()).toBeUndefined();
    });

    it('still shows the shuffle when both of its timers are overdue at once', () => {
      vi.useFakeTimers();
      renderLayer();
      act(() => {
        shuffle(100);
      });

      // A page too busy to run anything until well past the shuffle's end:
      // it is shown all the same, for its whole duration from then.
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(shuffleOf()?.hasStarted).toBe(true);

      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(shuffleOf()).toBeUndefined();
    });

    it('deals the reshuffled Pioche only once the shuffle is over', () => {
      vi.useFakeTimers();
      const { container } = renderLayer();
      const dealt = () => container.querySelector('.card.animation-draw');

      // As planned: the card lands at 300ms, the shuffle runs from 300 to
      // 550ms, the draw leaves at 550ms. The card leaves 200ms late.
      act(() => {
        retraitCard(200);
        shuffle(300);
        drawAfterReshuffle(550);
      });

      wait(550);
      expect(shuffleOf()?.hasStarted).toBe(true);
      expect(dealt()).toBeNull();

      wait(199);
      expect(dealt()).toBeNull();

      // The shuffle ends at 750ms, and the draw leaves.
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(shuffleOf()).toBeUndefined();
      expect(dealt()).not.toBeNull();
      expect(context!.activeAnimations.find((animation) => animation.animationType === 'draw')?.hasStarted).toBe(true);
    });

    it('deals the reshuffled Pioche one stagger at a time, as planned, when the Remélange is on time', () => {
      vi.useFakeTimers();
      renderLayer();

      // The card lands at 300ms, the shuffle runs from 300 to 550ms, and the
      // refill deals three cards 500ms apart from then.
      let draws: string[] = [];
      act(() => {
        retraitCard(0);
        shuffle(300);
        draws = [drawAfterReshuffle(550, 0, 2), drawAfterReshuffle(1050, 500, 3), drawAfterReshuffle(1550, 1000, 4)];
      });

      expect(startTimesOf(draws, 1600)).toEqual([550, 1050, 1550]);
    });

    it('keeps the stagger of the cards dealt from the reshuffled Pioche when the Remélange runs late', () => {
      vi.useFakeTimers();
      renderLayer();

      // Planned as above, but the last Retrait card leaves a second late: it
      // lands at 1300ms and the shuffle ends at 1550ms. By then every draw is
      // past its delay; they still leave 500ms apart, from 1550ms on — not
      // all three in one frame.
      let draws: string[] = [];
      act(() => {
        retraitCard(1000);
        shuffle(300);
        draws = [drawAfterReshuffle(550, 0, 2), drawAfterReshuffle(1050, 500, 3), drawAfterReshuffle(1550, 1000, 4)];
      });

      expect(startTimesOf(draws, 2600)).toEqual([1550, 2050, 2550]);
    });

    it('does not hold back a draw that has started when another Remélange begins', () => {
      vi.useFakeTimers();
      const { container } = renderLayer();
      act(() => {
        drawAfterReshuffle(0);
      });
      expect(container.querySelector('.card.animation-draw')).not.toBeNull();

      act(() => {
        retraitCard(0);
        shuffle(300);
      });
      expect(container.querySelector('.card.animation-draw')).not.toBeNull();
    });
  });
});
