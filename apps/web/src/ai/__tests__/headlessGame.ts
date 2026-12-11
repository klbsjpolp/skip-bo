import { gameReducer, initialGameState, planStartOfTurnDraw, type GameAction, type GameState } from '@skipbo/game-core';

import { chooseMove } from '@/ai/computeBestMove';
import { getAIProfile } from '@/ai/aiConfig';
import type { AiDifficulty } from '@/ai/aiDifficulty';

/** Small, fast, seedable PRNG (mulberry32) to stand in for `Math.random`. */
export const createSeededRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export interface HeadlessGameResult {
  winnerIndex: number | null;
  turns: number;
  /** Every action the seats chose, in order, with the seat that chose it. */
  actions: Array<{ seat: number; action: GameAction; stateBefore: GameState }>;
  finalState: GameState;
}

const MAX_TURNS = 600;
const MAX_ACTIONS_PER_TURN = 80;

/**
 * Plays a whole game between AI seats through the real reducer, with the same
 * turn-boundary draw the game machine performs, and no delays or animations.
 * The caller owns `Math.random` (seed it for a reproducible game).
 *
 * Throws if a seat ever makes an illegal move or fails to hand the turn on —
 * guarantees every difficulty must keep.
 */
export const playHeadlessGame = (seats: readonly AiDifficulty[], stockSize: number): HeadlessGameResult => {
  let state = initialGameState({ playerCount: seats.length, stockSize });
  state = { ...state, players: state.players.map((player) => ({ ...player, isAI: true })) };
  const profiles = seats.map((difficulty) => getAIProfile(difficulty));
  const actions: HeadlessGameResult['actions'] = [];
  let turns = 0;

  while (!state.gameIsOver && turns < MAX_TURNS) {
    turns++;
    state = gameReducer(state, planStartOfTurnDraw(state).action);
    const seat = state.currentPlayerIndex;

    for (let step = 0; step < MAX_ACTIONS_PER_TURN; step++) {
      const action = chooseMove(state, profiles[seat]);
      actions.push({ seat, action, stateBefore: state });
      state = gameReducer(state, action);

      if (state.message.code.startsWith('INVALID')) {
        throw new Error(`Seat ${seat} (${seats[seat]}) chose an illegal ${action.type} on turn ${turns}`);
      }

      if (state.gameIsOver || state.currentPlayerIndex !== seat) {
        break;
      }
    }

    if (!state.gameIsOver && state.currentPlayerIndex === seat) {
      throw new Error(`Seat ${seat} (${seats[seat]}) stalled on turn ${turns}`);
    }
  }

  return { winnerIndex: state.winnerIndex, turns, actions, finalState: state };
};
