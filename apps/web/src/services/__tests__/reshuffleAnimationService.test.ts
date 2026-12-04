import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CardAnimationData } from '@/contexts/CardAnimationContext';
import {
  buildRefillTimeline,
  getReshuffleFlightDuration,
  getReshuffleGap,
  prefersReducedMotion,
  REDUCED_MOTION_SHUFFLE_DURATION_MS,
  SHUFFLE_DURATION_MS,
  triggerReshuffleAnimations,
} from '@/services/reshuffleAnimationService';

const card = (value: number) => ({ value, isSkipBo: false });

describe('getReshuffleGap', () => {
  it('keeps the 100ms gap for a small Retrait', () => {
    expect(getReshuffleGap(5)).toBe(100);
    expect(getReshuffleGap(9)).toBe(100);
  });

  it('shrinks the gap so departures spread over at most 800ms', () => {
    expect(getReshuffleGap(36)).toBeCloseTo(800 / 35);
    expect((36 - 1) * getReshuffleGap(36)).toBeCloseTo(800);
  });

  it('never goes below 20ms, and needs no gap for a single card', () => {
    expect(getReshuffleGap(200)).toBe(20);
    expect(getReshuffleGap(1)).toBe(0);
    expect(getReshuffleGap(0)).toBe(0);
  });
});

describe('buildRefillTimeline', () => {
  it('staggers plain draws from the base delay when there is no Remélange', () => {
    const timeline = buildRefillTimeline({
      drawDurations: [400, 400, 400],
      reshuffle: null,
      staggerDelay: 500,
      baseDelay: 100,
      reducedMotion: false,
    });

    expect(timeline.drawDelays).toEqual([100, 600, 1100]);
    expect(timeline.reshuffleDelays).toEqual([]);
    expect(timeline.shuffle).toBeNull();
    expect(timeline.totalDuration).toBe(1500);
  });

  it('deals the old Pioche, then the Remélange and its shuffle, then the rest', () => {
    const timeline = buildRefillTimeline({
      drawDurations: [400, 400, 400, 400],
      reshuffle: { drawIndex: 1, cardCount: 3, flightDuration: 300 },
      staggerDelay: 500,
      baseDelay: 0,
      reducedMotion: false,
    });

    // One draw from the old Pioche, then the Retrait leaves at 500ms.
    expect(timeline.drawDelays[0]).toBe(0);
    expect(timeline.reshuffleDelays).toEqual([500, 600, 700]);
    // Last card lands at 700 + 300; the shuffle follows.
    expect(timeline.shuffle).toEqual({ delay: 1000, duration: SHUFFLE_DURATION_MS });
    const postStart = 1000 + SHUFFLE_DURATION_MS;
    expect(timeline.drawDelays.slice(1)).toEqual([postStart, postStart + 500, postStart + 1000]);
    expect(timeline.totalDuration).toBe(postStart + 1000 + 400);
  });

  it('waits for a draw from the old Pioche that outlasts the stagger', () => {
    const timeline = buildRefillTimeline({
      drawDurations: [800, 400],
      reshuffle: { drawIndex: 1, cardCount: 2, flightDuration: 300 },
      staggerDelay: 500,
      baseDelay: 0,
      reducedMotion: false,
    });

    expect(timeline.reshuffleDelays).toEqual([800, 900]);
  });

  it('starts the Remélange at once when the Pioche was already empty', () => {
    const timeline = buildRefillTimeline({
      drawDurations: [400],
      reshuffle: { drawIndex: 0, cardCount: 2, flightDuration: 300 },
      staggerDelay: 500,
      baseDelay: 250,
      reducedMotion: false,
    });

    expect(timeline.reshuffleDelays).toEqual([250, 350]);
    expect(timeline.drawDelays).toEqual([650 + SHUFFLE_DURATION_MS]);
  });

  it('replaces the flights with a short shuffle under reduced motion', () => {
    const timeline = buildRefillTimeline({
      drawDurations: [400, 400],
      reshuffle: { drawIndex: 1, cardCount: 30, flightDuration: 300 },
      staggerDelay: 500,
      baseDelay: 0,
      reducedMotion: true,
    });

    expect(timeline.reshuffleDelays).toEqual([]);
    expect(timeline.shuffle).toEqual({ delay: 500, duration: REDUCED_MOTION_SHUFFLE_DURATION_MS });
    expect(timeline.drawDelays).toEqual([0, 500 + REDUCED_MOTION_SHUFFLE_DURATION_MS]);
  });

  it('skips the shuffle for an empty Retrait', () => {
    const timeline = buildRefillTimeline({
      drawDurations: [400],
      reshuffle: { drawIndex: 0, cardCount: 0, flightDuration: 300 },
      staggerDelay: 500,
      baseDelay: 0,
      reducedMotion: false,
    });

    expect(timeline.shuffle).toBeNull();
    expect(timeline.drawDelays).toEqual([0]);
  });
});

describe('prefersReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads the reduced-motion media query', () => {
    const matchMedia = vi.fn((query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
    vi.stubGlobal('matchMedia', matchMedia);

    expect(prefersReducedMotion()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('is false when matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined);

    expect(prefersReducedMotion()).toBe(false);
  });
});

describe('triggerReshuffleAnimations', () => {
  const startAnimation = vi.fn((animation: Omit<CardAnimationData, 'id'>) => {
    void animation;
    return 'animation-id';
  });

  const mountCenterArea = (): void => {
    const centerArea = document.createElement('div');
    centerArea.className = 'center-area';
    const deck = document.createElement('div');
    deck.className = 'deck';
    deck.getBoundingClientRect = () => ({ left: 0, top: 0, width: 80, height: 120 }) as DOMRect;
    const retreat = document.createElement('div');
    retreat.setAttribute('data-retreat-pile', '');
    retreat.getBoundingClientRect = () => ({ left: 600, top: 0, width: 80, height: 120 }) as DOMRect;
    centerArea.append(deck, retreat);
    document.body.appendChild(centerArea);
  };

  beforeEach(() => {
    document.body.innerHTML = '';
    startAnimation.mockClear();
  });

  it('flies the Retrait top card first, face up to face down, then queues the shuffle', () => {
    mountCenterArea();
    const cards = [card(1), card(2), card(3)];

    triggerReshuffleAnimations(
      { startAnimation },
      cards,
      { reshuffleDelays: [0, 100, 200], shuffle: { delay: 500, duration: SHUFFLE_DURATION_MS } },
      300,
    );

    const calls = startAnimation.mock.calls.map(([animation]) => animation);
    expect(calls.slice(0, 3).map((animation) => animation.card.value)).toEqual([3, 2, 1]);
    expect(calls.slice(0, 3).map((animation) => animation.sourceInfo.index)).toEqual([2, 1, 0]);
    expect(calls[0]).toMatchObject({
      animationType: 'reshuffle',
      sourceRevealed: true,
      targetRevealed: false,
      initialDelay: 0,
      duration: 300,
      startPosition: { x: 640, y: 60 },
      endPosition: { x: 40, y: 60 },
    });
    expect(calls[3]).toMatchObject({ animationType: 'shuffle', initialDelay: 500, duration: SHUFFLE_DURATION_MS });
  });

  it('skips a departure that has no Retrait card behind it', () => {
    mountCenterArea();

    triggerReshuffleAnimations({ startAnimation }, [card(7)], { reshuffleDelays: [0, 100], shuffle: null }, 300);

    expect(startAnimation).toHaveBeenCalledTimes(1);
    expect(startAnimation.mock.calls[0][0].card.value).toBe(7);
  });

  it('fires nothing when the board is not mounted', () => {
    triggerReshuffleAnimations({ startAnimation }, [card(1)], { reshuffleDelays: [0], shuffle: null }, 300);

    expect(startAnimation).not.toHaveBeenCalled();
    expect(getReshuffleFlightDuration()).toBeNull();
  });

  it('measures the Retrait→Pioche flight', () => {
    mountCenterArea();

    // 600px at 0.5px/ms is capped at the 800ms maximum flight.
    expect(getReshuffleFlightDuration()).toBe(800);
  });
});
