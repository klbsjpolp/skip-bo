import type { GameState, MoveResult } from '@skipbo/game-core';

import { SeatDisconnectBadge } from '@/components/SeatDisconnectBadge';
import { VictoryEffects } from '@/components/VictoryEffects';
import { DiscardPiles } from '@/components/player-area/DiscardPiles';
import { HandSection } from '@/components/player-area/HandSection';
import { StockPile } from '@/components/player-area/StockPile';
import { countHandCards, getSeatName, getSeatState } from '@/game/seatLayout';
import { cn } from '@/lib/utils';

export interface SeatSummaryProps {
  gameState: GameState;
  playerIndex: number;
  selectCard: (source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => void;
  playCard: (buildPileIndex: number) => Promise<MoveResult>;
  discardCard: (discardPileIndex: number) => Promise<MoveResult>;
  clearSelection: () => void;
  /** When this seat's connection dropped (online only). */
  disconnectedAt?: string;
}

/**
 * Compact public summary of a remote seat, for tables of 3 or 4 (local AI
 * seats and online players alike): a readable header — name, turn marker,
 * stock and hand counts — over the seat's piles drawn small. Everything public
 * stays visible (stock top card, the top of all four discard piles, the hand's
 * backs); nothing is folded away.
 *
 * The piles are the ordinary pile components, drawn at the zoom the
 * `.seat-summary-cards` block declares (`styles/layout.css`). They keep the
 * DOM hooks every flight is routed by (`.player-area[data-player-index]`,
 * `.stock-pile`, `.hand-area`, `.discard-piles`) and the masking of a card in
 * flight, so a move by this seat animates from and to it like the heads-up
 * opponent area; the flights read the zoom to leave and land at its size.
 */
export function SeatSummary({
  gameState,
  playerIndex,
  selectCard,
  playCard,
  discardCard,
  clearSelection,
  disconnectedAt,
}: SeatSummaryProps) {
  const player = gameState.players[playerIndex];
  const name = getSeatName(gameState.players, playerIndex);
  const seatState = getSeatState(gameState, playerIndex);
  const isCurrentPlayer = gameState.currentPlayerIndex === playerIndex;
  const isWinner = seatState === 'winner';
  const pileProps = {
    player,
    playerIndex,
    isCurrentPlayer,
    gameState,
    selectCard,
    playCard,
    discardCard,
    clearSelection,
  };

  return (
    <section
      className={cn('player-area seat-summary ring-3', isCurrentPlayer && 'active-turn', isWinner && 'winner')}
      data-seat-role="opponent"
      data-player-index={playerIndex}
      data-player-seat={player.seatIndex}
      data-player-state={seatState}
      data-testid="seat-summary"
      aria-label={`Zone de ${name}`}
      aria-current={seatState === 'active' ? 'true' : undefined}
    >
      <div className="bg-layer" />
      {isWinner && <VictoryEffects />}
      <div className="content-layer seat-summary-content">
        <div className="seat-summary-header">
          <h2 className="seat-summary-name" data-testid="seat-summary-name">
            {seatState === 'active' ? <span className="seat-summary-turn-marker" aria-hidden="true" /> : null}
            <span className="truncate">{name}</span>
            {disconnectedAt ? <SeatDisconnectBadge disconnectedAt={disconnectedAt} /> : null}
          </h2>
          <p className="seat-summary-counts">
            <span data-testid="seat-summary-stock-count">Talon {player.stockPile.length}</span>
            <span>Main {countHandCards(player)}</span>
          </p>
        </div>
        <div className="seat-summary-cards">
          <StockPile {...pileProps} showCountLabel={false} />
          <HandSection {...pileProps} showLabel={false} />
          <DiscardPiles {...pileProps} showLabel={false} />
        </div>
      </div>
    </section>
  );
}
