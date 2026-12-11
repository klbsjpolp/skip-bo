import type { Card, HandRefillReshuffle } from '@skipbo/game-core';
import {
  calculateAnimationDuration,
  getDeckPosition,
  getHandCardAngle,
  getHandSlotLayoutPosition,
  getCardZoom,
} from '@/utils/cardPositions';
import type { CardAnimationData } from '@/contexts/CardAnimationContext.tsx';
import {
  buildRefillTimeline,
  getReshuffleFlightDuration,
  prefersReducedMotion,
  triggerReshuffleAnimations,
  type RefillTimeline,
} from '@/services/reshuffleAnimationService';

type DrawAnimationPrimitives = { startAnimation: (animationData: Omit<CardAnimationData, 'id'>) => string };

const getDrawAnimationMetrics = (
  playerIndex: number,
  handIndex: number,
): {
  startPosition: { x: number; y: number };
  endPosition: { x: number; y: number };
  endAngleDeg: number;
  /** The zoom the destination hand draws its cards at (1 on a full-size area). */
  endScale: number;
  duration: number;
} | null => {
  try {
    const playerAreaElement = document.querySelector<HTMLElement>(`.player-area[data-player-index="${playerIndex}"]`);
    const centerAreaElement = document.querySelector('.center-area') as HTMLElement;

    if (!playerAreaElement || !centerAreaElement) {
      console.warn('Required DOM elements not found for draw animation');
      return null;
    }

    // Calculate start position (deck)
    const startPosition = getDeckPosition(centerAreaElement);

    // Calculate end position (hand slot)
    const handContainer = playerAreaElement.querySelector('.hand-area') as HTMLElement;
    if (!handContainer) {
      console.warn('Hand container not found for draw animation');
      return null;
    }

    const endPosition = getHandSlotLayoutPosition(handContainer, handIndex);
    const endAngleDeg = getHandCardAngle(handContainer, handIndex);
    const duration = calculateAnimationDuration(startPosition, endPosition);

    return {
      startPosition,
      endPosition,
      endAngleDeg,
      endScale: getCardZoom(handContainer),
      duration,
    };
  } catch (error) {
    console.warn('Draw animation failed:', error);
    return null;
  }
};

const triggerDrawAnimation = (
  anim: DrawAnimationPrimitives,
  playerIndex: number,
  card: Card,
  handIndex: number,
  initialDelay: number = 0,
  afterReshuffle: boolean = false,
  afterReshuffleDelay?: number,
): { duration: number; animationId: string } => {
  const metrics = getDrawAnimationMetrics(playerIndex, handIndex);
  if (!metrics) {
    return { duration: 0, animationId: '' };
  }

  try {
    const animationId = anim.startAnimation({
      card,
      startPosition: metrics.startPosition,
      endPosition: metrics.endPosition,
      endAngleDeg: metrics.endAngleDeg,
      ...(metrics.endScale !== 1 ? { endScale: metrics.endScale } : {}),
      sourceRevealed: false, // Cards drawn from deck are face-down
      targetRevealed: playerIndex === 0, // Reveal to human player only
      animationType: 'draw',
      initialDelay,
      duration: metrics.duration,
      afterReshuffle,
      afterReshuffleDelay,
      sourceInfo: {
        playerIndex,
        source: 'deck',
        index: handIndex, // For draw animations, store the destination hand index
        discardPileIndex: undefined,
      },
    });

    return { duration: metrics.duration + initialDelay, animationId };
  } catch (error) {
    console.warn('Draw animation failed:', error);
  }

  return { duration: 0, animationId: '' };
};

/**
 * Lay out a refill: the draws (with the flight each one would take) and, when
 * the refill reshuffles, the Remélange between them. A draw whose DOM cannot
 * be measured keeps its place in the sequence with a zero flight.
 */
const planRefill = (
  playerIndex: number,
  handIndices: number[],
  staggerDelay: number,
  baseDelay: number,
  reshuffle: HandRefillReshuffle | null,
): { timeline: RefillTimeline; flightDuration: number; measured: boolean[]; showsReshuffle: boolean } => {
  const metrics = handIndices.map((handIndex) => getDrawAnimationMetrics(playerIndex, handIndex));
  // A Remélange that cannot be shown (board not mounted) takes no time.
  const flightDuration = reshuffle ? getReshuffleFlightDuration() : null;
  const showsReshuffle = reshuffle !== null && flightDuration !== null;
  const timeline = buildRefillTimeline({
    drawDurations: metrics.map((metric) => metric?.duration ?? 0),
    reshuffle:
      reshuffle && flightDuration !== null
        ? { drawIndex: reshuffle.drawIndex, cardCount: reshuffle.cards.length, flightDuration }
        : null,
    staggerDelay,
    baseDelay,
    reducedMotion: prefersReducedMotion(),
  });

  return {
    timeline,
    flightDuration: flightDuration ?? 0,
    measured: metrics.map((metric) => metric !== null),
    showsReshuffle,
  };
};

export const calculateMultipleDrawAnimationDuration = (
  playerIndex: number,
  handIndices: number[],
  staggerDelay: number = 500,
  baseDelay: number = 0,
  reshuffle: HandRefillReshuffle | null = null,
): number => {
  if (handIndices.length === 0) {
    return 0;
  }

  const { timeline, measured } = planRefill(playerIndex, handIndices, staggerDelay, baseDelay, reshuffle);

  // Nothing measurable or shown (board not mounted): nothing would animate.
  return measured.some(Boolean) || timeline.shuffle ? timeline.totalDuration : 0;
};

/**
 * Trigger a refill's draw animations with staggered start times (no
 * cumulative delays). When the refill reshuffles, the Remélange plays after
 * the draws the old Pioche could cover and before the rest.
 */
export const triggerMultipleDrawAnimations = async (
  anim: DrawAnimationPrimitives,
  playerIndex: number,
  cards: Card[],
  handIndices: number[],
  staggerDelay: number = 500,
  baseDelay: number = 0,
  reshuffle: HandRefillReshuffle | null = null,
): Promise<number> => {
  if (cards.length !== handIndices.length) {
    console.warn('Cards and hand indices arrays must have the same length');
    return 0;
  }

  if (cards.length === 0) {
    return 0;
  }

  const { timeline, flightDuration, measured, showsReshuffle } = planRefill(
    playerIndex,
    handIndices,
    staggerDelay,
    baseDelay,
    reshuffle,
  );

  if (reshuffle && showsReshuffle) {
    triggerReshuffleAnimations(anim, reshuffle.cards, timeline, flightDuration);
  }

  cards.forEach((card, index) => {
    if (measured[index]) {
      const afterReshuffle = reshuffle !== null && index >= reshuffle.drawIndex;
      // A card dealt from the reshuffled Pioche waits for the Pioche to be
      // free, which can be later than planned; this is where it then stands in
      // the stagger, counted from the first card dealt from it.
      const afterReshuffleDelay = afterReshuffle
        ? timeline.drawDelays[index] - timeline.drawDelays[reshuffle.drawIndex]
        : undefined;
      triggerDrawAnimation(
        anim,
        playerIndex,
        card,
        handIndices[index],
        timeline.drawDelays[index],
        afterReshuffle,
        afterReshuffleDelay,
      );
    }
  });

  return measured.some(Boolean) || timeline.shuffle ? timeline.totalDuration : 0;
};
