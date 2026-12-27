import type { GameState } from '@skipbo/game-core';

import type { AnimationDriver } from '@/services/animationDriver';

/**
 * Local games shared by several humans on one device. Pure: no React, no DOM.
 *
 * The machine's state keeps a fixed seat order. The board, on the other hand,
 * always draws the seat using the device at index 0 (`LOCAL_PLAYER_INDEX`), so
 * the state is rotated around that seat before it is rendered or animated —
 * the same viewer-relative convention online views follow.
 */

/** Whether several humans take turns on this device. Local states only. */
export const isPassAndPlay = (gameState: GameState): boolean =>
  gameState.players.filter((player) => !player.isAI).length > 1;

/**
 * Names every seat of a pass-and-play table ("Joueur 1", "Joueur 2", "IA 1"…),
 * so a seat keeps its name wherever the rotation draws it. A lone human's game
 * is returned untouched: its seats are named by position (`getSeatName`).
 */
export const nameLocalSeats = (gameState: GameState): GameState => {
  if (!isPassAndPlay(gameState)) return gameState;

  const aiCount = gameState.players.filter((player) => player.isAI).length;
  const humanCount = gameState.players.length - aiCount;
  return {
    ...gameState,
    // Humans are dealt first (`initialGameState`).
    players: gameState.players.map((player, index) => ({
      ...player,
      name: !player.isAI ? `Joueur ${index + 1}` : aiCount > 1 ? `IA ${index - humanCount + 1}` : 'IA',
    })),
  };
};

const toRenderedIndex = (seatIndex: number, viewerSeatIndex: number, playerCount: number): number =>
  (seatIndex - viewerSeatIndex + playerCount) % playerCount;

/** The state as the board draws it for a seat: that seat first, turn order kept. */
export const rotateToSeat = (gameState: GameState, viewerSeatIndex: number): GameState => {
  if (viewerSeatIndex === 0) return gameState;

  const { players } = gameState;
  return {
    ...gameState,
    players: [...players.slice(viewerSeatIndex), ...players.slice(0, viewerSeatIndex)],
    currentPlayerIndex: toRenderedIndex(gameState.currentPlayerIndex, viewerSeatIndex, players.length),
    winnerIndex:
      gameState.winnerIndex === null ? null : toRenderedIndex(gameState.winnerIndex, viewerSeatIndex, players.length),
  };
};

/**
 * A driver that takes the machine's seat indices and animates the areas the
 * board currently draws those seats in.
 */
export const createSeatDriver = (
  driver: AnimationDriver,
  viewerSeatIndex: number,
  playerCount: number,
): AnimationDriver => {
  if (viewerSeatIndex === 0) return driver;

  const rendered = (seatIndex: number) => toRenderedIndex(seatIndex, viewerSeatIndex, playerCount);
  return {
    ...driver,
    animateMove: (gameState, ...rest) => driver.animateMove(rotateToSeat(gameState, viewerSeatIndex), ...rest),
    animateDraws: (seatIndex, ...rest) => driver.animateDraws(rendered(seatIndex), ...rest),
    calculateDrawsDuration: (seatIndex, ...rest) => driver.calculateDrawsDuration(rendered(seatIndex), ...rest),
    animateCompletion: (gameState, ...rest) =>
      driver.animateCompletion(rotateToSeat(gameState, viewerSeatIndex), ...rest),
  };
};

/** The local hand lying face down, and how its player turns it up. */
export interface HandCover {
  playerName: string;
  /** Turns the hand up, or `null` while it is not this player's turn or the board is still turning to them. */
  onReveal: (() => void) | null;
}
