import { GameBoard, type GameBoardProps } from '@/components/GameBoard';
import { MultiSeatBoard } from '@/components/MultiSeatBoard';
import { isMultiSeatTable } from '@/game/seatLayout';

/**
 * Local shell: the human (`players[0]`) against 1 to 3 AIs. Heads-up keeps the
 * two-area board; 2 or 3 AIs get a compact summary each.
 */
export function LocalGameBoard(props: GameBoardProps) {
  return isMultiSeatTable(props.gameState.players.length) ? <MultiSeatBoard {...props} /> : <GameBoard {...props} />;
}
