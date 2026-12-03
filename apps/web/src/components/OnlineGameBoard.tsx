import { CenterArea } from '@/components/CenterArea';
import { GameStatusMessage } from '@/components/GameStatusMessage';
import { renderGameMessage } from '@/game/gameMessages';
import type { GameBoardProps } from '@/components/GameBoard';
import { GameBoard } from '@/components/GameBoard';
import { DiscardPiles, HandSection, PlayerArea, StockPile } from '@/components/PlayerArea';
import { VictoryEffects } from '@/components/VictoryEffects';
import { cn } from '@/lib/utils';

type OnlineGameBoardProps = GameBoardProps;

interface RemoteSeatProps {
  clearSelection: OnlineGameBoardProps['clearSelection'];
  discardCard: OnlineGameBoardProps['discardCard'];
  playCard: OnlineGameBoardProps['playCard'];
  gameState: OnlineGameBoardProps['gameState'];
  isCurrentPlayer: boolean;
  isWinner: boolean;
  player: OnlineGameBoardProps['gameState']['players'][number];
  playerIndex: number;
  selectCard: OnlineGameBoardProps['selectCard'];
  stackingZIndex: number;
}

function RemoteSeat({
  clearSelection,
  discardCard,
  playCard,
  gameState,
  isCurrentPlayer,
  isWinner,
  player,
  playerIndex,
  selectCard,
  stackingZIndex,
}: RemoteSeatProps) {
  return (
    <section
      className={cn('player-area ring-3', isCurrentPlayer && 'active-turn', isWinner && 'winner')}
      data-player-index={playerIndex}
      data-player-seat={player.seatIndex}
      data-player-state={isWinner ? 'winner' : isCurrentPlayer ? 'active' : 'idle'}
      style={{ zIndex: stackingZIndex }}
    >
      <div className="bg-layer" />
      {isWinner && <VictoryEffects />}
      <div className="content-layer flex h-full flex-wrap items-start gap-2 lg:gap-4">
        {player.name ? <div className="vertical-text self-center border-l border-primary">{player.name}</div> : null}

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

        <div className="xl:min-w-0">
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
        </div>

        <div className="grow" />

        <div className="xl:col-span-3">
          <DiscardPiles
            player={player}
            playerIndex={playerIndex}
            isCurrentPlayer={isCurrentPlayer}
            gameState={gameState}
            discardCard={discardCard}
            playCard={playCard}
            selectCard={selectCard}
            clearSelection={clearSelection}
          />
        </div>
      </div>
    </section>
  );
}

export function OnlineGameBoard({
  canPlayCard,
  clearSelection,
  discardCard,
  gameState,
  playCard,
  selectCard,
}: OnlineGameBoardProps) {
  if (gameState.players.length === 2) {
    return (
      <GameBoard
        gameState={gameState}
        selectCard={selectCard}
        playCard={playCard}
        discardCard={discardCard}
        clearSelection={clearSelection}
        canPlayCard={canPlayCard}
      />
    );
  }

  const localPlayer = gameState.players[0];
  const remotePlayers = gameState.players.slice(1);
  const winner = gameState.winnerIndex !== null ? gameState.players[gameState.winnerIndex] : null;

  return (
    <div className={cn('game-board max-w-7xl mx-auto', winner && 'game-board-victory')} data-testid="game-board">
      {remotePlayers.length > 0 ? (
        <div className="mb-4 grid gap-3 grid-cols-1">
          {remotePlayers.map((player, remotePlayerOffset) => {
            const playerIndex = remotePlayerOffset + 1;

            return (
              <RemoteSeat
                key={`remote-seat-${player.seatIndex ?? playerIndex}`}
                clearSelection={clearSelection}
                discardCard={discardCard}
                playCard={playCard}
                gameState={gameState}
                isCurrentPlayer={gameState.currentPlayerIndex === playerIndex}
                isWinner={gameState.winnerIndex === playerIndex}
                player={player}
                playerIndex={playerIndex}
                selectCard={selectCard}
                // Higher z-index for earlier-DOM seats so draw animations
                // portaled into a top seat's hand-area aren't covered by the
                // seat rendered below it.
                stackingZIndex={20 + (remotePlayers.length - remotePlayerOffset)}
              />
            );
          })}
        </div>
      ) : null}

      <CenterArea gameState={gameState} playCard={playCard} canPlayCard={canPlayCard} />

      <GameStatusMessage text={renderGameMessage(gameState.message)} />

      <PlayerArea
        player={localPlayer}
        playerIndex={0}
        isCurrentPlayer={gameState.currentPlayerIndex === 0}
        isWinner={gameState.winnerIndex === 0}
        gameState={gameState}
        selectCard={selectCard}
        playCard={playCard}
        discardCard={discardCard}
        clearSelection={clearSelection}
      />
    </div>
  );
}
