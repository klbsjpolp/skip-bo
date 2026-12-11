import type { GameBoardProps } from '@/components/GameBoard';
import { GameBoard } from '@/components/GameBoard';
import { MultiSeatBoard } from '@/components/MultiSeatBoard';
import { isMultiSeatTable } from '@/game/seatLayout';

type OnlineGameBoardProps = GameBoardProps;

/**
 * Online shell. The view is viewer-relative — the local player is always
 * `players[0]` and the other seats follow in turn order — so the layout only
 * depends on how many seats the game locked in: heads-up keeps the two-area
 * board, 3 or 4 players get a compact public summary per remote seat. Online
 * animations are routed to whichever seat's area `data-player-index` names.
 */
export function OnlineGameBoard(props: OnlineGameBoardProps) {
  return isMultiSeatTable(props.gameState.players.length) ? <MultiSeatBoard {...props} /> : <GameBoard {...props} />;
}
