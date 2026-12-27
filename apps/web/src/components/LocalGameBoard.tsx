import { GameBoard, type GameBoardProps } from '@/components/GameBoard';
import { MultiSeatBoard } from '@/components/MultiSeatBoard';
import { isMultiSeatTable } from '@/game/seatLayout';
import { useBoardTurn } from '@/hooks/useBoardTurn';

/**
 * Local shell: the human using the device (`players[0]` of the view) against
 * 1 to 3 AI or human opponents. Heads-up keeps the two-area board; 2 or 3
 * opponents get a compact summary each. When the device passes to another human
 * the areas fly to their new places, and the hand can be revealed once they land.
 */
export function LocalGameBoard(props: GameBoardProps) {
  const isTurning = useBoardTurn(props.gameState);
  const handCover = props.handCover && isTurning ? { ...props.handCover, onReveal: null } : props.handCover;
  const Board = isMultiSeatTable(props.gameState.players.length) ? MultiSeatBoard : GameBoard;

  return <Board {...props} handCover={handCover} />;
}
