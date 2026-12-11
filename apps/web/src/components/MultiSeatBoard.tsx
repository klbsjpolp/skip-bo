import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

import { CenterArea } from '@/components/CenterArea';
import type { GameBoardProps } from '@/components/GameBoard';
import { GameStatusMessage } from '@/components/GameStatusMessage';
import { PlayerArea } from '@/components/PlayerArea';
import { SeatSummary } from '@/components/SeatSummary';
import { Button } from '@/components/ui/button';
import { renderBoardMessage } from '@/game/gameMessages';
import { LOCAL_PLAYER_INDEX } from '@/game/pileIntents';
import { getRemoteSeatIndices, isLocalHandFolded } from '@/game/seatLayout';
import { cn } from '@/lib/utils';

/**
 * The board for a table of 3 or 4 seats, shared by the local shell (human vs
 * 2 or 3 AIs) and the online shell (3 or 4 players). Heads-up tables keep
 * `GameBoard`; each shell picks.
 *
 * Every remote seat is a compact public summary (`SeatSummary`), in turn
 * order from the local seat, above the shared center table; the local seat
 * keeps the full player area. On a phone the local seat sticks to the bottom
 * of the screen when the page scrolls, and its hand — the only private
 * information on screen — can be folded while another seat plays, which puts
 * the stock and the four discard piles on a single row.
 */
export function MultiSeatBoard({
  gameState,
  selectCard,
  playCard,
  discardCard,
  clearSelection,
  canPlayCard,
}: GameBoardProps) {
  const [foldRequested, setFoldRequested] = useState(false);
  const localPlayer = gameState.players[LOCAL_PLAYER_INDEX];
  const isLocalTurn = gameState.currentPlayerIndex === LOCAL_PLAYER_INDEX;
  const handFolded = isLocalHandFolded(foldRequested, gameState);
  const canFoldHand = !isLocalTurn && !gameState.gameIsOver;
  const callbacks = { selectCard, playCard, discardCard, clearSelection };

  return (
    <div
      className={cn(
        'game-board multi-seat-board max-w-7xl mx-auto',
        gameState.winnerIndex !== null && 'game-board-victory',
      )}
      data-testid="game-board"
      data-seat-count={gameState.players.length}
    >
      <div className="remote-seats" data-testid="remote-seats">
        {getRemoteSeatIndices(gameState.players.length).map((playerIndex) => (
          <SeatSummary
            key={`seat-${gameState.players[playerIndex].seatIndex ?? playerIndex}`}
            gameState={gameState}
            playerIndex={playerIndex}
            {...callbacks}
          />
        ))}
      </div>

      <CenterArea gameState={gameState} playCard={playCard} canPlayCard={canPlayCard} />

      <div className="flex items-center gap-2">
        <div className="min-w-0 grow">
          <GameStatusMessage text={renderBoardMessage(gameState)} compact />
        </div>
        {canFoldHand ? (
          <Button
            type="button"
            size="xs"
            variant="secondary"
            className="gap-1 sm:hidden"
            aria-pressed={foldRequested}
            data-testid="local-hand-fold-toggle"
            onClick={() => setFoldRequested((folded) => !folded)}
          >
            {foldRequested ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            {foldRequested ? 'Voir ma main' : 'Replier ma main'}
          </Button>
        ) : null}
      </div>

      <div className="local-seat">
        <PlayerArea
          player={localPlayer}
          playerIndex={LOCAL_PLAYER_INDEX}
          isCurrentPlayer={isLocalTurn}
          isWinner={gameState.winnerIndex === LOCAL_PLAYER_INDEX}
          gameState={gameState}
          handFolded={handFolded}
          {...callbacks}
        />
      </div>
    </div>
  );
}
