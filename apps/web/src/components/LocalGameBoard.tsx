import { GameBoard, type GameBoardProps } from '@/components/GameBoard';
import { MultiSeatBoard } from '@/components/MultiSeatBoard';
import { isMultiSeatTable } from '@/game/seatLayout';

/**
 * Local shell: the human using the device (`players[0]` of the view) against
 * 1 to 3 AI or human opponents. Heads-up keeps the two-area board; 2 or 3
 * opponents get a compact summary each.
 */
export function LocalGameBoard(props: GameBoardProps) {
  return isMultiSeatTable(props.gameState.players.length) ? <MultiSeatBoard {...props} /> : <GameBoard {...props} />;
}
