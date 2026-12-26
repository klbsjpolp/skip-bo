import { CenterArea } from '@/components/CenterArea';
import type { GameBoardProps } from '@/components/GameBoard';
import { GameStatusMessage } from '@/components/GameStatusMessage';
import { PlayerArea } from '@/components/PlayerArea';
import { SeatSummary } from '@/components/SeatSummary';
import { renderBoardMessage } from '@/game/gameMessages';
import { LOCAL_PLAYER_INDEX } from '@/game/pileIntents';
import { findSeatDisconnect } from '@/game/seatDisconnect';
import { getRemoteSeatIndices, getSeatName } from '@/game/seatLayout';
import { cn } from '@/lib/utils';
import { useOpponentSize } from '@/state/opponentSize';

/**
 * The board for a table of 3 or 4 seats, shared by the local shell (2 or
 * 3 opponents, AI or human) and the online shell (3 or 4 players). Heads-up tables keep
 * `GameBoard`; each shell picks.
 *
 * The remote seats sit above the shared center table, in turn order from the
 * local seat. The player chooses their size (`state/opponentSize.ts`): `small`
 * draws each as a compact public summary (`SeatSummary`), `large` as the same
 * full player area as the local seat, under its name. On a phone the local seat sticks to the bottom
 * of the screen when the page scrolls.
 */
export function MultiSeatBoard({
  gameState,
  selectCard,
  playCard,
  discardCard,
  clearSelection,
  canPlayCard,
  disconnectedSeats,
  handCover,
}: GameBoardProps) {
  const opponentSize = useOpponentSize(gameState.players.length);
  const localPlayer = gameState.players[LOCAL_PLAYER_INDEX];
  const isLocalTurn = gameState.currentPlayerIndex === LOCAL_PLAYER_INDEX;
  const callbacks = { selectCard, playCard, discardCard, clearSelection };

  return (
    <div
      className={cn(
        'game-board multi-seat-board max-w-7xl mx-auto',
        gameState.winnerIndex !== null && 'game-board-victory',
      )}
      data-testid="game-board"
      data-seat-count={gameState.players.length}
      data-opponent-size={opponentSize}
    >
      <div className="remote-seats" data-testid="remote-seats">
        {getRemoteSeatIndices(gameState.players.length).map((playerIndex) => {
          const player = gameState.players[playerIndex];
          const key = `seat-${player.seatIndex ?? playerIndex}`;
          const disconnectedAt = findSeatDisconnect(disconnectedSeats, player.seatIndex);

          return opponentSize === 'large' ? (
            <PlayerArea
              key={key}
              player={player}
              playerIndex={playerIndex}
              displayName={getSeatName(gameState.players, playerIndex)}
              isCurrentPlayer={gameState.currentPlayerIndex === playerIndex}
              isWinner={gameState.winnerIndex === playerIndex}
              disconnectedAt={disconnectedAt}
              gameState={gameState}
              {...callbacks}
            />
          ) : (
            <SeatSummary
              key={key}
              gameState={gameState}
              playerIndex={playerIndex}
              disconnectedAt={disconnectedAt}
              {...callbacks}
            />
          );
        })}
      </div>

      <CenterArea gameState={gameState} playCard={playCard} canPlayCard={canPlayCard} />

      <GameStatusMessage text={renderBoardMessage(gameState)} compact />

      <div className="local-seat">
        <PlayerArea
          player={localPlayer}
          playerIndex={LOCAL_PLAYER_INDEX}
          isCurrentPlayer={isLocalTurn}
          isWinner={gameState.winnerIndex === LOCAL_PLAYER_INDEX}
          handCover={handCover}
          gameState={gameState}
          {...callbacks}
        />
      </div>
    </div>
  );
}
