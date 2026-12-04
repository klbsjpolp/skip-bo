import { getRetreatPileAngle, type Card } from '@skipbo/game-core';

import type { CardAnimationData } from '@/contexts/CardAnimationContext';
import { calculateAnimationDuration, getDeckPosition, getRetreatPilePosition } from '@/utils/cardPositions';

/**
 * The Remélange animation: every Retrait card flies to the Pioche, top card
 * first, turning face down on the way; the Pioche then shuffles briefly before
 * the rest of the refill is dealt. The departures are spread over at most
 * `RESHUFFLE_SPREAD_MS`, so a large Retrait shortens the gap between cards
 * instead of lengthening the animation.
 */
export const RESHUFFLE_SPREAD_MS = 800;
export const RESHUFFLE_MIN_GAP_MS = 20;
export const RESHUFFLE_MAX_GAP_MS = 100;
/** The Pioche's shuffle once the last Retrait card has landed. */
export const SHUFFLE_DURATION_MS = 250;
/** Reduced motion: no flights, only a short fade and pulse on the Pioche. */
export const REDUCED_MOTION_SHUFFLE_DURATION_MS = 300;

type AnimationPrimitives = { startAnimation: (animationData: Omit<CardAnimationData, 'id'>) => string };

/** Gap between two Retrait departures for a Remélange of `cardCount` cards. */
export const getReshuffleGap = (cardCount: number): number => {
  if (cardCount <= 1) {
    return 0;
  }

  return Math.min(RESHUFFLE_MAX_GAP_MS, Math.max(RESHUFFLE_MIN_GAP_MS, RESHUFFLE_SPREAD_MS / (cardCount - 1)));
};

export interface RefillTimelineInput {
  /** Flight duration of each draw, in draw order. */
  drawDurations: number[];
  /** The Remélange inside this refill, or null when the Pioche suffices. */
  reshuffle: { drawIndex: number; cardCount: number; flightDuration: number } | null;
  staggerDelay: number;
  baseDelay: number;
  reducedMotion: boolean;
}

export interface RefillTimeline {
  /** Start delay of each draw, in draw order. */
  drawDelays: number[];
  /** Start delay of each Retrait card, in departure order (top card first). */
  reshuffleDelays: number[];
  /** The Pioche's shuffle, when the refill has a Remélange. */
  shuffle: { delay: number; duration: number } | null;
  /** When the last part of the refill ends. */
  totalDuration: number;
}

/**
 * Schedule a refill in the order the rules deal it: draws from the Pioche,
 * then the Remélange (Retrait flights, then the shuffle), then the draws that
 * come out of the reshuffled Pioche. Pure, so the sequencing is testable
 * without a DOM.
 */
export const buildRefillTimeline = ({
  drawDurations,
  reshuffle,
  staggerDelay,
  baseDelay,
  reducedMotion,
}: RefillTimelineInput): RefillTimeline => {
  const drawIndex = reshuffle ? Math.min(reshuffle.drawIndex, drawDurations.length) : drawDurations.length;
  // The Retrait leaves on the next stagger slot, but never before the draws
  // from the old Pioche have landed: a long draw can outlast the stagger.
  const reshuffleStart = Math.max(
    baseDelay + drawIndex * staggerDelay,
    ...drawDurations.slice(0, drawIndex).map((duration, index) => baseDelay + index * staggerDelay + duration),
  );

  let reshuffleDelays: number[] = [];
  let shuffle: RefillTimeline['shuffle'] = null;
  if (reshuffle && reducedMotion) {
    shuffle = { delay: reshuffleStart, duration: REDUCED_MOTION_SHUFFLE_DURATION_MS };
  } else if (reshuffle && reshuffle.cardCount > 0) {
    const gap = getReshuffleGap(reshuffle.cardCount);
    reshuffleDelays = Array.from({ length: reshuffle.cardCount }, (_, index) => reshuffleStart + index * gap);
    shuffle = {
      delay: reshuffleDelays[reshuffleDelays.length - 1] + reshuffle.flightDuration,
      duration: SHUFFLE_DURATION_MS,
    };
  }

  const postReshuffleStart = shuffle ? shuffle.delay + shuffle.duration : reshuffleStart;
  const drawDelays = drawDurations.map((_, index) =>
    index < drawIndex ? baseDelay + index * staggerDelay : postReshuffleStart + (index - drawIndex) * staggerDelay,
  );

  const totalDuration = Math.max(
    0,
    ...drawDelays.map((delay, index) => delay + drawDurations[index]),
    // The shuffle starts when the last flight lands, so it bounds every flight.
    shuffle ? shuffle.delay + shuffle.duration : 0,
  );

  return { drawDelays, reshuffleDelays, shuffle, totalDuration };
};

/** True when the viewer asked the system for reduced motion. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Flight time from the Retrait to the Pioche, or null when the board is not mounted. */
export const getReshuffleFlightDuration = (): number | null => {
  const centerAreaElement = document.querySelector<HTMLElement>('.center-area');
  if (!centerAreaElement) {
    return null;
  }

  return calculateAnimationDuration(getRetreatPilePosition(centerAreaElement), getDeckPosition(centerAreaElement));
};

/**
 * Fly the Retrait cards to the Pioche (top card first, face up turning face
 * down) and queue the Pioche's shuffle. `cards` is the Retrait bottom card
 * first; `timeline` comes from `buildRefillTimeline`.
 */
export const triggerReshuffleAnimations = (
  anim: AnimationPrimitives,
  cards: Card[],
  timeline: Pick<RefillTimeline, 'reshuffleDelays' | 'shuffle'>,
  flightDuration: number,
): void => {
  const centerAreaElement = document.querySelector<HTMLElement>('.center-area');
  if (!centerAreaElement) {
    console.warn('Center area not found for reshuffle animation');
    return;
  }

  const retreatPosition = getRetreatPilePosition(centerAreaElement);
  const deckPosition = getDeckPosition(centerAreaElement);

  timeline.reshuffleDelays.forEach((initialDelay, departureIndex) => {
    const retreatIndex = cards.length - 1 - departureIndex;
    const card = cards[retreatIndex];
    if (!card) {
      return;
    }

    anim.startAnimation({
      card,
      startPosition: retreatPosition,
      endPosition: deckPosition,
      startAngleDeg: getRetreatPileAngle(retreatIndex),
      endAngleDeg: 0,
      animationType: 'reshuffle',
      sourceRevealed: true,
      targetRevealed: false,
      initialDelay,
      duration: flightDuration,
      sourceInfo: { playerIndex: -1, source: 'retreat', index: retreatIndex },
    });
  });

  if (timeline.shuffle) {
    // A card-less marker: CardAnimationLayer renders nothing for it, the
    // Pioche shuffles while it is started, and it keeps waitForAnimations()
    // (and so the turn) waiting until the shuffle is over.
    anim.startAnimation({
      card: { value: 0, isSkipBo: false },
      startPosition: deckPosition,
      endPosition: deckPosition,
      animationType: 'shuffle',
      sourceRevealed: false,
      targetRevealed: false,
      initialDelay: timeline.shuffle.delay,
      duration: timeline.shuffle.duration,
      sourceInfo: { playerIndex: -1, source: 'deck', index: -1 },
    });
  }
};
