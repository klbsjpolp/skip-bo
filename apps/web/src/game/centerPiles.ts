import { RETREAT_PILE_PREVIEW_LIMIT, type Card, type GameState } from '@skipbo/game-core';

import type { CardAnimationData } from '@/contexts/CardAnimationContext';

export interface CenterPilesView {
  /** Pioche count as the board should show it while cards are in flight. */
  deckCount: number;
  /** Whether the Pioche shows a card back (rather than the empty slot). */
  showDeckBack: boolean;
  /** The Pioche's shuffle after a Remélange is playing. */
  isShuffling: boolean;
  /** Retrait count as the board should label it while cards are in flight. */
  retreatCount: number;
  /** The Retrait cards to draw (at most the preview limit), bottom card first. */
  retreatPreviewCards: Card[];
  /** Absolute Retrait index of `retreatPreviewCards[0]`. */
  retreatPreviewStartIndex: number;
}

/**
 * What the Pioche and the Retrait show, given the committed state and the
 * animations in flight. The committed state is already past the move, so
 * cards still travelling are masked out of their destination and kept on
 * their source until they leave:
 *
 * - a completed build pile lands on the Retrait card by card;
 * - during a Remélange the Retrait empties card by card, top first, and the
 *   Pioche fills as each card lands;
 * - every draw is counted in the Pioche until it leaves.
 */
export const getCenterPilesView = (
  gameState: Pick<GameState, 'deck' | 'completedBuildPiles'>,
  activeAnimations: readonly CardAnimationData[],
): CenterPilesView => {
  // A settled "play" animation whose targetPileLength is 0 means the play
  // landed on a build pile that was just cleared by completion — i.e. the
  // card it carries is already in completedBuildPiles in the committed view.
  // Hide it on the retreat pile until the play animation lands; otherwise it
  // flashes there before the play animation visually delivers it. This
  // closes the microtask gap that exists when the snapshot handler registers
  // the play animation before the completion animations (e.g. in older paths
  // or any future caller that doesn't batch them in one tick).
  //
  // When matching 'complete' animations are already registered for the same
  // build pile, the play card is conceptually one of the cards being
  // retreated (it ends up in completedBuildPiles right behind the others),
  // so it would be double-counted with the 'complete' count below — skip it.
  const pendingCompletionPlayCount = activeAnimations.filter(
    (animation) =>
      animation.animationType === 'play' &&
      animation.targetSettledInState &&
      animation.targetInfo?.source === 'build' &&
      animation.targetPileLength === 0 &&
      !activeAnimations.some(
        (other) =>
          other.animationType === 'complete' &&
          other.sourceInfo.source === 'build' &&
          other.sourceInfo.index === animation.targetInfo?.index,
      ),
  ).length;
  const inboundRetreatCount =
    activeAnimations.filter((animation) => animation.animationType === 'complete').length + pendingCompletionPlayCount;

  const reshuffleFlights = activeAnimations.filter((animation) => animation.animationType === 'reshuffle');
  // The committed Pioche is already past the refill: a draw still waiting to
  // leave, from the old Pioche or the reshuffled one, is still in it.
  const pendingDeckDraws = activeAnimations.filter(
    (animation) =>
      animation.animationType === 'draw' && animation.sourceInfo.source === 'deck' && !animation.hasStarted,
  ).length;

  // While a Remélange is in flight the real Retrait is whatever has not left
  // yet. The committed one is empty by then — or, for the instant before a
  // local draw actor commits its result, still the pre-move Retrait those
  // very flights carry — so it is not counted on top.
  const retreatCards =
    reshuffleFlights.length > 0
      ? reshuffleFlights
          .filter((animation) => !animation.hasStarted)
          .sort((a, b) => a.sourceInfo.index - b.sourceInfo.index)
          .map((animation) => animation.card)
      : gameState.completedBuildPiles;
  const visibleRetreatCount = Math.max(retreatCards.length - inboundRetreatCount, 0);
  const visibleRetreatCards =
    visibleRetreatCount === retreatCards.length ? retreatCards : retreatCards.slice(0, visibleRetreatCount);
  const retreatPreviewStartIndex = Math.max(visibleRetreatCount - RETREAT_PILE_PREVIEW_LIMIT, 0);

  const deckCount = Math.max(gameState.deck.length - reshuffleFlights.length + pendingDeckDraws, 0);
  // Keep the deck back visible while draws from the old Pioche are still
  // leaving it. In online mode the server snapshot drops deck.length to 0
  // before the staggered draw animations finish, which would otherwise flash
  // "Vide".
  const deckIsDealing = activeAnimations.some(
    (animation) =>
      animation.animationType === 'draw' &&
      animation.sourceInfo.source === 'deck' &&
      !animation.afterReshuffle &&
      !animation.hasStarted,
  );

  return {
    deckCount,
    showDeckBack: deckCount > 0 || deckIsDealing,
    isShuffling: activeAnimations.some((animation) => animation.animationType === 'shuffle' && animation.hasStarted),
    // The count already includes cards still landing from a completion (the
    // label states the pile's size, the preview shows what has arrived), but
    // drops as each Remélange card leaves.
    retreatCount: retreatCards.length,
    retreatPreviewCards: visibleRetreatCards.slice(-RETREAT_PILE_PREVIEW_LIMIT),
    retreatPreviewStartIndex,
  };
};
