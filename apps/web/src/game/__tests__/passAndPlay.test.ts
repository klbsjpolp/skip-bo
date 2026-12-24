import { describe, expect, it, vi } from 'vitest';
import { initialGameState } from '@skipbo/game-core';

import { createSeatDriver, nameLocalSeats, rotateToSeat } from '@/game/passAndPlay';
import { renderBoardMessage } from '@/game/gameMessages';
import { noopAnimationDriver } from '@/services/animationDriver';

const deal = (playerCount: number, humanCount: number) => nameLocalSeats(initialGameState({ playerCount, humanCount }));
const names = (state: ReturnType<typeof deal>) => state.players.map((player) => player.name);

describe('passAndPlay', () => {
  it('names the seats only when several humans share the device', () => {
    expect(names(deal(4, 1))).toEqual([undefined, undefined, undefined, undefined]);
    expect(names(deal(3, 2))).toEqual(['Joueur 1', 'Joueur 2', 'IA']);
    expect(names(deal(4, 2))).toEqual(['Joueur 1', 'Joueur 2', 'IA 1', 'IA 2']);
  });

  it('rotates the state around the seat using the device', () => {
    const state = { ...deal(3, 2), currentPlayerIndex: 2, winnerIndex: 0 };
    const view = rotateToSeat(state, 1);

    expect(names(view)).toEqual(['Joueur 2', 'IA', 'Joueur 1']);
    expect(view).toMatchObject({ currentPlayerIndex: 1, winnerIndex: 2 });
    expect(rotateToSeat(state, 0)).toBe(state);
  });

  it('animates seats where the board draws them', async () => {
    const driver = {
      ...noopAnimationDriver,
      animateMove: vi.fn(() => 0),
      animateDraws: vi.fn(async () => 0),
      calculateDrawsDuration: vi.fn(() => 0),
      animateCompletion: vi.fn(() => 0),
    };
    const seatDriver = createSeatDriver(driver, 1, 3);
    const state = { ...deal(3, 2), currentPlayerIndex: 2 };

    await seatDriver.animateDraws(2, [], [0], 500);
    seatDriver.calculateDrawsDuration(0, [0]);
    seatDriver.animateMove(state, { type: 'PLAY_CARD', buildPile: 0 });
    seatDriver.animateCompletion(state, 0, [], 0);

    expect(driver.animateDraws).toHaveBeenCalledWith(1, [], [0], 500);
    expect(driver.calculateDrawsDuration).toHaveBeenCalledWith(2, [0]);
    const rotated = expect.objectContaining({ currentPlayerIndex: 1 }) as unknown;
    expect(driver.animateMove).toHaveBeenCalledWith(rotated, { type: 'PLAY_CARD', buildPile: 0 });
    expect(driver.animateCompletion).toHaveBeenCalledWith(rotated, 0, [], 0);
    expect(createSeatDriver(driver, 0, 3)).toBe(driver);
  });

  it('names players in the status line, heads-up included', () => {
    const state = { ...deal(2, 2), currentPlayerIndex: 1 };
    const message = { code: 'TURN_ENDED', previousPlayerIsAI: false, nextPlayerIsAI: false } as const;

    expect(renderBoardMessage({ ...state, message })).toBe('Tour de Joueur 1 terminé. Tour de Joueur 2');
    expect(renderBoardMessage({ ...state, winnerIndex: 1, message: { code: 'GAME_WON', winnerIsAI: false } })).toBe(
      'La partie est gagnée par Joueur 2 !',
    );
  });
});
