import type { Card as CardType, GameState, MoveResult, Player } from '@skipbo/game-core';
import { Eye } from 'lucide-react';
import { useRef, type MouseEventHandler } from 'react';

import { Card } from '@/components/Card';
import { KeyHint } from '@/components/KeyHint';
import { Button } from '@/components/ui/button';
import { useCardAnimation } from '@/contexts/useCardAnimation.ts';
import { useIsDragSource } from '@/contexts/useDrag';
import { HAND_KEYS } from '@/game/keyboardActions';
import type { HandCover } from '@/game/passAndPlay';
import { applyBoardIntent, resolvePileIntent, LOCAL_PLAYER_INDEX } from '@/game/pileIntents';
import { useDraggableCard } from '@/hooks/useDraggableCard';
import { useHandTurnDown } from '@/hooks/useHandTurnDown';
import { cn } from '@/lib/utils';
import { HAND_Y_OFFSETS } from '@/utils/cardPositions';

export interface HandSectionProps {
  player: Player;
  playerIndex: number;
  isCurrentPlayer: boolean;
  gameState: GameState;
  selectCard: (source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => void;
  playCard: (buildPileIndex: number) => Promise<MoveResult>;
  discardCard: (discardPileIndex: number) => Promise<MoveResult>;
  clearSelection: () => void;
  /** Whether the vertical "Main" label is shown (a compact seat summary omits it). */
  showLabel?: boolean;
  /** Set while the hand must lie face down (local pass-and-play). */
  handCover?: HandCover;
}

export function HandSection({
  player,
  playerIndex,
  isCurrentPlayer,
  gameState,
  selectCard,
  playCard,
  discardCard,
  clearSelection,
  showLabel = true,
  handCover,
}: HandSectionProps) {
  const { isCardBeingAnimated } = useCardAnimation();
  // The local seat, which is the only one whose cards are face-up and
  // grabbable. This read `!player.isAI`, which online was only true because
  // the view marked every remote seat as AI-controlled to make exactly this
  // check work; position is what it always meant.
  const isLocalSeat = playerIndex === LOCAL_PLAYER_INDEX;
  const handRef = useRef<HTMLDivElement>(null);
  const isTurnedDown = useHandTurnDown(handCover !== undefined, player.name ?? '', handRef);
  const isFaceUp = isLocalSeat && !isTurnedDown;
  const handOverlaps = player.hand.length > 4;

  const handCardOnClick: MouseEventHandler = (e) => {
    e.stopPropagation();

    // The only DOM-derived part of the decision; everything after it is the
    // shared, pure resolver. A missing or malformed attribute yields `NaN`,
    // which resolves to an empty slot and so to no intent at all.
    const index = parseInt(e.currentTarget.parentElement?.getAttribute('data-card-index') || '');

    applyBoardIntent(resolvePileIntent({ kind: 'hand', playerIndex, index }, gameState), {
      selectCard,
      clearSelection,
      discardCard,
    });
  };

  return (
    <div className={cn('flex items-center gap-2', handCover && 'relative')}>
      {showLabel ? <h2 className="vertical-text">Main</h2> : null}
      <div ref={handRef} className={cn('hand-area', handOverlaps && 'overlap-hand')}>
        {player.hand.map((card, index) => (
          <div
            className="card-holder inline-flex flex-nowrap w-[calc(var(--hand-area-width)/5)] h-card"
            key={`hand-${index}`}
            data-card-index={index}
            style={{
              // @ts-expect-error custom var
              '--card-rotate': `${(index - Math.floor(5 / 2)) * 4}deg`,
              // Declared here so `layout.css` can place the key badge on this
              // slot's column without the component knowing the fan geometry.
              '--hand-slot-index': index,
            }}
          >
            {isCardBeingAnimated(playerIndex, 'hand', index) || isCardBeingAnimated(playerIndex, 'deck', index) ? (
              <div
                className="card opacity-0 pointer-events-none"
                style={
                  handOverlaps
                    ? {
                        left: `calc(${index} * (var(--card-width) - 10px))`,
                        top: `${HAND_Y_OFFSETS[index]}px`,
                        zIndex: index,
                      }
                    : undefined
                }
              />
            ) : isFaceUp && !handCover && isCurrentPlayer && card ? (
              <DraggableHandCard
                card={card}
                index={index}
                playerIndex={playerIndex}
                gameState={gameState}
                selectCard={selectCard}
                playCard={playCard}
                discardCard={discardCard}
                onClick={handCardOnClick}
                overlapIndex={handOverlaps ? index : undefined}
              />
            ) : (
              <Card
                hint={`Hand card ${index + 1}`}
                card={card}
                isRevealed={isFaceUp}
                onClick={handCover ? undefined : handCardOnClick}
                isSelected={
                  gameState.selectedCard?.source === 'hand' &&
                  gameState.selectedCard.index === index &&
                  gameState.currentPlayerIndex === playerIndex
                }
                canBeGrabbed={isFaceUp && isCurrentPlayer}
                overlapIndex={handOverlaps ? index : undefined}
              />
            )}
            <KeyHint code={HAND_KEYS[index]} playerIndex={playerIndex} />
          </div>
        ))}
      </div>
      {/* Over the whole hand, so tapping the face-down cards turns them up. */}
      {handCover?.onReveal ? (
        <button
          type="button"
          className="group absolute inset-0 z-20 flex cursor-pointer items-center justify-center outline-none transition-opacity duration-200 starting:opacity-0"
          onClick={handCover.onReveal}
          aria-label={`${handCover.playerName} : révéler ma main`}
          data-testid="reveal-hand"
        >
          <Button
            asChild
            size="sm"
            className="gap-1.5 shadow-lg group-focus-visible:ring-[3px] group-focus-visible:ring-ring"
          >
            <span>
              <Eye aria-hidden="true" className="size-4" />
              Révéler ma main
            </span>
          </Button>
        </button>
      ) : null}
    </div>
  );
}

interface DraggableHandCardProps {
  card: CardType;
  index: number;
  playerIndex: number;
  gameState: GameState;
  selectCard: HandSectionProps['selectCard'];
  playCard: HandSectionProps['playCard'];
  discardCard: HandSectionProps['discardCard'];
  onClick: MouseEventHandler;
  overlapIndex?: number;
}

function DraggableHandCard({
  card,
  index,
  playerIndex,
  gameState,
  selectCard,
  playCard,
  discardCard,
  onClick,
  overlapIndex,
}: DraggableHandCardProps) {
  const source = { kind: 'hand' as const, index };
  const draggable = useDraggableCard({
    source,
    card,
    enabled: true,
    gameState,
    selectCard,
    playCard,
    discardCard,
  });
  const isDragging = useIsDragSource(source);
  return (
    <Card
      hint={`Hand card ${index + 1}`}
      card={card}
      isRevealed
      onClick={onClick}
      isSelected={
        gameState.selectedCard?.source === 'hand' &&
        gameState.selectedCard.index === index &&
        gameState.currentPlayerIndex === playerIndex
      }
      canBeGrabbed
      overlapIndex={overlapIndex}
      className={isDragging ? 'is-drag-source' : undefined}
      extraProps={draggable}
    />
  );
}
