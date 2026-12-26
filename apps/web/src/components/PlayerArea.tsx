import type { GameState, MoveResult, Player } from '@skipbo/game-core';
import type { CSSProperties } from 'react';

import { SeatDisconnectBadge } from '@/components/SeatDisconnectBadge';
import { VictoryEffects } from '@/components/VictoryEffects';
import { DiscardPiles } from '@/components/player-area/DiscardPiles';
import { HandSection } from '@/components/player-area/HandSection';
import { StockPile } from '@/components/player-area/StockPile';
import type { HandCover } from '@/game/passAndPlay';
import { LOCAL_PLAYER_INDEX } from '@/game/pileIntents';
import { cn } from '@/lib/utils';

export { DiscardPiles, HandSection, StockPile };

export interface PlayerAreaProps {
  player: Player;
  playerIndex: number;
  isCurrentPlayer: boolean;
  isWinner: boolean;
  gameState: GameState;
  selectCard: (source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => void;
  playCard: (buildPileIndex: number) => Promise<MoveResult>;
  discardCard: (discardPileIndex: number) => Promise<MoveResult>;
  clearSelection: () => void;
  /**
   * The name to show, when the seat's own is not enough: at a table of 3 or 4,
   * local AI seats have none and must still be told apart.
   */
  displayName?: string;
  /** When this seat's connection dropped (online only). */
  disconnectedAt?: string;
  /** Set while this hand must lie face down (local pass-and-play, local seat only). */
  handCover?: HandCover;
}

export function PlayerArea({
  player,
  playerIndex,
  isCurrentPlayer,
  isWinner,
  gameState,
  selectCard,
  playCard,
  discardCard,
  clearSelection,
  displayName,
  disconnectedAt,
  handCover,
}: PlayerAreaProps) {
  // Seat role and player kind are different questions, and reading one off the
  // other is what announced a human opponent as the AI player. Position says
  // whose area this is; `isAI` says only whether a real AI drives it, which
  // online is never.
  const isLocalSeat = playerIndex === LOCAL_PLAYER_INDEX;
  const name = displayName ?? player.name;
  const ariaLabel = isLocalSeat
    ? 'Votre zone'
    : displayName
      ? `Zone de ${displayName}`
      : player.isAI
        ? 'Zone du joueur IA'
        : "Zone de l'adversaire";

  // Nothing in the area can be picked up until its player has turned the hand up.
  const canAct = isCurrentPlayer && !handCover;

  return (
    <div
      className={cn('player-area ring-3', isCurrentPlayer && 'active-turn', isWinner && 'winner')}
      data-seat-role={isLocalSeat ? 'local' : 'opponent'}
      data-player-index={playerIndex}
      data-player-state={isWinner ? 'winner' : isCurrentPlayer ? 'active' : 'idle'}
      data-testid={isLocalSeat ? 'local-player-area' : 'opponent-player-area'}
      // A named seat is a landmark that says whose turn it is, like `SeatSummary`.
      role={displayName ? 'region' : undefined}
      aria-current={displayName && isCurrentPlayer && !isWinner ? 'true' : undefined}
      aria-label={ariaLabel}
      // Read by `layout.css` to make room under a stacked seat's tall piles.
      style={{ '--tallest-discard': Math.max(1, ...player.discardPiles.map((pile) => pile.length)) } as CSSProperties}
    >
      <div className="bg-layer" />
      {isWinner && <VictoryEffects />}
      <div className="content-layer flex items-center gap-1 lg:gap-4 h-full flex-wrap">
        {(name || disconnectedAt) && (
          <h2 className="vertical-text border-l border-primary">
            {name}
            {disconnectedAt ? <SeatDisconnectBadge className="ms-1" disconnectedAt={disconnectedAt} /> : null}
          </h2>
        )}
        <StockPile
          player={player}
          playerIndex={playerIndex}
          isCurrentPlayer={canAct}
          gameState={gameState}
          selectCard={selectCard}
          playCard={playCard}
          discardCard={discardCard}
          clearSelection={clearSelection}
        />
        <HandSection
          handCover={handCover}
          player={player}
          playerIndex={playerIndex}
          isCurrentPlayer={canAct}
          gameState={gameState}
          selectCard={selectCard}
          playCard={playCard}
          discardCard={discardCard}
          clearSelection={clearSelection}
        />
        <div className="grow"></div>
        <DiscardPiles
          player={player}
          playerIndex={playerIndex}
          isCurrentPlayer={canAct}
          gameState={gameState}
          playCard={playCard}
          discardCard={discardCard}
          selectCard={selectCard}
          clearSelection={clearSelection}
        />
      </div>
    </div>
  );
}
