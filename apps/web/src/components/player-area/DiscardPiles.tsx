import type { Card as CardType, GameState, MoveResult, Player } from '@skipbo/game-core';
import type { CSSProperties } from 'react';

import { Card } from '@/components/Card';
import { EmptyCard } from '@/components/EmptyCard.tsx';
import { KeyHint } from '@/components/KeyHint';
import { useIsDiscardPileArmed } from '@/contexts/useBoardKeyboard';
import { DISCARD_KEYS } from '@/game/keyboardActions';
import { applyBoardIntent, canDiscardFromSource, resolvePileIntent, LOCAL_PLAYER_INDEX } from '@/game/pileIntents';
import { useCardAnimation } from '@/contexts/useCardAnimation.ts';
import { useDrag, useIsDragSource } from '@/contexts/useDrag';
import { useDraggableCard } from '@/hooks/useDraggableCard';
import { cn } from '@/lib/utils';

export interface DiscardPilesProps {
  player: Player;
  playerIndex: number;
  isCurrentPlayer: boolean;
  gameState: GameState;
  selectCard: (source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => void;
  playCard: (buildPileIndex: number) => Promise<MoveResult>;
  discardCard: (discardPileIndex: number) => Promise<MoveResult>;
  clearSelection: () => void;
  /** Whether the vertical "Défausses" label is shown (a compact seat summary omits it). */
  showLabel?: boolean;
  /**
   * Whether each pile carries its card count above it. A compact seat summary
   * needs it: its piles show their top card only, not a readable stack.
   */
  showCounts?: boolean;
}

export function DiscardPiles({
  player,
  playerIndex,
  isCurrentPlayer,
  gameState,
  selectCard,
  playCard,
  discardCard,
  clearSelection,
  showLabel = true,
  showCounts = false,
}: DiscardPilesProps) {
  return (
    <div className="flex items-center gap-2" style={{ '--card-rotate': '0deg' } as CSSProperties}>
      {showLabel ? <h2 className="min-w-fit vertical-text">Défausses</h2> : null}
      <div className="discard-piles">
        {player.discardPiles.map((pile, pileIndex) => (
          <DiscardPile
            key={`discard-${pileIndex}`}
            pile={pile}
            pileIndex={pileIndex}
            playerIndex={playerIndex}
            isCurrentPlayer={isCurrentPlayer}
            gameState={gameState}
            selectCard={selectCard}
            playCard={playCard}
            discardCard={discardCard}
            clearSelection={clearSelection}
            showCount={showCounts}
          />
        ))}
      </div>
    </div>
  );
}

interface DiscardPileProps {
  playerIndex: number;
  isCurrentPlayer: boolean;
  gameState: GameState;
  selectCard: DiscardPilesProps['selectCard'];
  playCard: DiscardPilesProps['playCard'];
  discardCard: DiscardPilesProps['discardCard'];
  clearSelection: () => void;
  pile: CardType[];
  pileIndex: number;
  showCount: boolean;
}

function DiscardPile({
  pile,
  pileIndex,
  playerIndex,
  isCurrentPlayer,
  gameState,
  selectCard,
  playCard,
  discardCard,
  clearSelection,
  showCount,
}: DiscardPileProps) {
  const { activeAnimations, isCardBeingAnimated } = useCardAnimation();
  const { session: dragSession } = useDrag();
  const isArmed = useIsDiscardPileArmed(pileIndex, playerIndex);
  // The local seat, which is the only one whose cards are face-up and
  // grabbable. This read `!player.isAI`, which online was only true because
  // the view marked every remote seat as AI-controlled to make exactly this
  // check work; position is what it always meant.
  const isLocalSeat = playerIndex === LOCAL_PLAYER_INDEX;
  const hasIncomingDiscardAnimation = activeAnimations.some(
    (animation) =>
      animation.animationType === 'discard' &&
      animation.targetSettledInState &&
      animation.targetInfo?.source === 'discard' &&
      animation.targetInfo.playerIndex === playerIndex &&
      animation.targetInfo.discardPileIndex === pileIndex &&
      animation.targetPileLength !== undefined &&
      pile.length === animation.targetPileLength,
  );

  const computedPiles = pile.map((card, cardIdx) => {
    const isTopCard = cardIdx === pile.length - 1;
    const isAnimated =
      isTopCard && (isCardBeingAnimated(playerIndex, 'discard', cardIdx, pileIndex) || hasIncomingDiscardAnimation);

    return { card, cardIdx, isAnimated, key: `discard-${pileIndex}-card-${cardIdx}` };
  });

  // True while the pile's only card is still masked behind the flying
  // animated replica — visually the pile still reads as empty, so the
  // "Vide" placeholder should stay shown rather than flip to hidden and
  // back, which would otherwise mount a second empty-card on top of it.
  const soleCardMasked = computedPiles.length === 1 && computedPiles[0].isAnimated;

  // A card still in flight is not on the pile yet, so it is not counted.
  const visibleCount = computedPiles.filter(({ isAnimated }) => !isAnimated).length;

  const canInteract = isLocalSeat && isCurrentPlayer;

  const handleDiscardPilePress = () => {
    applyBoardIntent(resolvePileIntent({ kind: 'discard', playerIndex, index: pileIndex }, gameState), {
      selectCard,
      clearSelection,
      discardCard,
    });
  };

  const canDropFromSelection =
    isLocalSeat && isCurrentPlayer && !!gameState.selectedCard && canDiscardFromSource(gameState.selectedCard.source);
  const isDragActive = dragSession !== null;
  const canDropFromDrag =
    isDragActive &&
    dragSession.validDiscardPiles.has(pileIndex) &&
    playerIndex === gameState.currentPlayerIndex &&
    isLocalSeat;
  const canDrop = isDragActive ? canDropFromDrag : canDropFromSelection;
  const isDragOver =
    canDropFromDrag && dragSession?.hovered?.kind === 'discard' && dragSession.hovered.index === pileIndex;

  return (
    <div
      className={cn(
        'drop-indicator discard-pile-stack relative',
        canDrop && 'can-drop',
        isDragOver && 'is-drag-over',
        isArmed && 'is-armed',
      )}
      data-pile-index={pileIndex}
      data-drop-target={canDropFromDrag ? 'discard' : undefined}
      data-drop-index={canDropFromDrag ? pileIndex : undefined}
      data-armed={isArmed ? 'true' : undefined}
      role={canInteract ? 'button' : undefined}
      tabIndex={canInteract ? 0 : undefined}
      aria-label={`Défausse ${pileIndex + 1}`}
      onClick={(e) => {
        e.stopPropagation();
        handleDiscardPilePress();
      }}
      onKeyDown={(e) => {
        if (!canInteract) {
          return;
        }

        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleDiscardPilePress();
        }
      }}
      style={{
        height: `calc(var(--card-height) + var(--stack-diff) * ${pile.length <= 1 ? 0 : pile.length - 1})`,
      }}
    >
      <EmptyCard
        canDropCard={computedPiles.length === 0}
        hideLabel={computedPiles.length > 0 && !soleCardMasked}
        className="absolute inset-0"
      />
      {computedPiles.map(({ card, cardIdx, isAnimated, key }) => {
        if (isAnimated) {
          return (
            <div
              key={key}
              className="card opacity-0 pointer-events-none"
              style={{ top: `${cardIdx * 20}px`, zIndex: cardIdx }}
            />
          );
        }
        const isTop = cardIdx === pile.length - 1;
        return (
          <DiscardCard
            key={key}
            card={card}
            pileIndex={pileIndex}
            cardIndex={cardIdx}
            playerIndex={playerIndex}
            isTop={isTop}
            canDrag={isTop && isLocalSeat && isCurrentPlayer}
            gameState={gameState}
            selectCard={selectCard}
            playCard={playCard}
            discardCard={discardCard}
          />
        );
      })}
      <KeyHint code={DISCARD_KEYS[pileIndex]} playerIndex={playerIndex} />
      {showCount && visibleCount > 0 ? <span className="discard-pile-count">{visibleCount}</span> : null}
    </div>
  );
}

interface DiscardCardProps {
  card: CardType;
  pileIndex: number;
  cardIndex: number;
  playerIndex: number;
  isTop: boolean;
  canDrag: boolean;
  gameState: GameState;
  selectCard: DiscardPileProps['selectCard'];
  playCard: DiscardPileProps['playCard'];
  discardCard: DiscardPileProps['discardCard'];
}

/**
 * Every card in a pile renders through this one component, draggable or not.
 * Splitting it into two components by position would reuse the same React key
 * for a different element type as a card stops being the top one, which
 * remounts the DOM node — and a freshly mounted node has no previous computed
 * style, so CSS transitions on it (Metro's clip-path collapse) never run.
 */
function DiscardCard({
  card,
  pileIndex,
  cardIndex,
  playerIndex,
  isTop,
  canDrag,
  gameState,
  selectCard,
  playCard,
  discardCard,
}: DiscardCardProps) {
  const source = { kind: 'discard' as const, index: cardIndex, discardPileIndex: pileIndex };
  const draggable = useDraggableCard({
    source,
    card,
    enabled: canDrag,
    gameState,
    selectCard,
    playCard,
    discardCard,
  });
  // `DragSource` identifies a discard card by pile and index only, with no
  // player, so the opponent's card at the same coordinates matches the session
  // just as well. Only a card that can actually be dragged can be the one being
  // dragged, which disambiguates without widening the drag protocol.
  const isDragging = useIsDragSource(source) && canDrag;
  const isSelected =
    gameState.selectedCard?.source === 'discard' &&
    gameState.selectedCard.discardPileIndex === pileIndex &&
    gameState.currentPlayerIndex === playerIndex &&
    isTop;
  return (
    <Card
      hint={`discard pile ${pileIndex + 1}, card ${cardIndex + 1}`}
      card={card}
      isRevealed={true}
      isSelected={isSelected}
      canBeGrabbed={canDrag}
      stackIndex={cardIndex}
      className={isDragging ? 'is-drag-source' : undefined}
      // Kept off non-draggable cards so they don't advertise drag-source
      // attributes they cannot honour.
      extraProps={canDrag ? draggable : undefined}
    />
  );
}
