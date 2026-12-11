import type { GameState, Player } from '@skipbo/game-core';

import { LOCAL_PLAYER_INDEX } from '@/game/pileIntents';

/**
 * How a table of 2 to 4 seats is laid out on screen. Pure: no React, no DOM.
 *
 * State order is not rendered order (runtime-invariants.md). Both boards
 * re-centre the local player on `players[0]` — locally the human is dealt
 * there, online the view is serialized viewer-relative — so the remote seats
 * are every other index, in turn order from the local seat: the first one
 * listed plays right after the local player.
 */

/** A heads-up table keeps the full two-area board; more seats switch to compact summaries. */
export const isMultiSeatTable = (playerCount: number): boolean => playerCount > 2;

/** Remote seats in turn order from the local seat (`players[1]` first). */
export const getRemoteSeatIndices = (playerCount: number): number[] =>
  Array.from({ length: Math.max(0, playerCount - 1) }, (_, offset) => LOCAL_PLAYER_INDEX + 1 + offset);

/**
 * The name a seat is shown under. Online views carry a name for every seat;
 * local games have none, so AI seats are "IA" — numbered by seat ("IA 1",
 * "IA 2", "IA 3") once there is more than one, the same names the game stats
 * record — and the human is "Vous".
 */
export const getSeatName = (players: readonly Player[], index: number): string => {
  const player = players[index];
  const name = player?.name?.trim();
  if (name) return name;
  if (!player?.isAI) return 'Vous';
  const aiCount = players.filter((candidate) => candidate.isAI).length;
  return aiCount > 1 ? `IA ${index}` : 'IA';
};

/** Cards a player holds; hands are fixed-length arrays with `null` holes. */
export const countHandCards = (player: Player): number => player.hand.filter((card) => card !== null).length;

export type SeatState = 'winner' | 'active' | 'idle';

/** The state a seat's area announces (`data-player-state`), winner first. */
export const getSeatState = (gameState: GameState, index: number): SeatState => {
  if (gameState.winnerIndex === index) return 'winner';
  if (gameState.winnerIndex === null && gameState.currentPlayerIndex === index) return 'active';
  return 'idle';
};

/**
 * Whether the local hand is folded away. Folding is a phone-only space saver
 * the player asks for; it never hides the hand on the local player's own turn
 * (the start-of-turn draw flies into it, and it is what they play from).
 */
export const isLocalHandFolded = (foldRequested: boolean, gameState: GameState): boolean =>
  foldRequested && gameState.currentPlayerIndex !== LOCAL_PLAYER_INDEX && !gameState.gameIsOver;
