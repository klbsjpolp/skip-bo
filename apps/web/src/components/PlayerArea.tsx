import type { GameState, MoveResult, Player } from '@skipbo/game-core';

import { VictoryEffects } from '@/components/VictoryEffects';
import { DiscardPiles } from '@/components/player-area/DiscardPiles';
import { HandSection } from '@/components/player-area/HandSection';
import { StockPile } from '@/components/player-area/StockPile';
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
   * Leaves the hand out (a phone folding the local hand while another seat
   * plays, `isLocalHandFolded`): the public piles stay, on one row.
   */
  handFolded?: boolean;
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
  handFolded = false,
}: PlayerAreaProps) {
  // Seat role and player kind are different questions, and reading one off the
  // other is what announced a human opponent as the AI player. Position says
  // whose area this is; `isAI` says only whether a real AI drives it, which
  // online is never.
  const isLocalSeat = playerIndex === LOCAL_PLAYER_INDEX;
  const ariaLabel = isLocalSeat ? 'Votre zone' : player.isAI ? 'Zone du joueur IA' : "Zone de l'adversaire";

  return (
    <div
      className={cn(
        'player-area ring-3',
        isCurrentPlayer && 'active-turn',
        isWinner && 'winner',
        handFolded && 'hand-folded',
      )}
      data-seat-role={isLocalSeat ? 'local' : 'opponent'}
      data-player-index={playerIndex}
      data-player-state={isWinner ? 'winner' : isCurrentPlayer ? 'active' : 'idle'}
      data-testid={isLocalSeat ? 'local-player-area' : 'opponent-player-area'}
      aria-label={ariaLabel}
    >
      <div className="bg-layer" />
      {isWinner && <VictoryEffects />}
      <div className="content-layer flex items-center gap-1 lg:gap-4 h-full flex-wrap">
        {player.name && <h2 className="vertical-text border-l border-primary">{player.name}</h2>}
        <StockPile
          player={player}
          playerIndex={playerIndex}
          isCurrentPlayer={isCurrentPlayer}
          gameState={gameState}
          selectCard={selectCard}
          playCard={playCard}
          discardCard={discardCard}
          clearSelection={clearSelection}
        />
        {handFolded ? null : (
          <HandSection
            player={player}
            playerIndex={playerIndex}
            isCurrentPlayer={isCurrentPlayer}
            gameState={gameState}
            selectCard={selectCard}
            playCard={playCard}
            discardCard={discardCard}
            clearSelection={clearSelection}
          />
        )}
        <div className="grow"></div>
        <DiscardPiles
          player={player}
          playerIndex={playerIndex}
          isCurrentPlayer={isCurrentPlayer}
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
