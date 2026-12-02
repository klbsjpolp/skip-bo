import { describe, expect, it } from 'vitest';

import { initialGameState } from '@skipbo/game-core';
import { resolvePlayerName, type RoomSummary } from '@klbsjpolp/realtime-core';

import { HIDDEN_CARD, serializeClientGameView } from '../src/views.js';

/** The serializer takes the room summary whole, so tests state one outright. */
const room = (overrides: Partial<RoomSummary> = {}): RoomSummary => ({
  connectedSeats: [0, 1],
  currentSeatIndex: null,
  disconnectedSeats: [],
  expiresAt: new Date('2026-04-04T12:00:00.000Z').toISOString(),
  hostSeatIndex: 0,
  lobbySeats: [],
  roomCode: 'ABC',
  seatCapacity: 2,
  status: 'ACTIVE',
  version: 1,
  ...overrides,
});

describe('serializeClientGameView', () => {
  it('redacts the opponent hand and keeps the local hand visible', () => {
    const state = initialGameState();
    state.players[1].isAI = false;

    const view = serializeClientGameView({ gameState: state, room: room(), viewerSeatIndex: 0 });

    expect(view.players[0].hand[0]).toEqual(state.players[0].hand[0]);
    expect(view.players[1].hand[0]).toEqual(HIDDEN_CARD);
  });

  it('keeps the full local stock pile visible while redacting opponent stock cards', () => {
    const state = initialGameState();
    state.players[1].isAI = false;
    state.players[0].stockPile = [
      { value: 3, isSkipBo: false },
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
    ];
    state.players[1].stockPile = [
      { value: 8, isSkipBo: false },
      { value: 9, isSkipBo: false },
      { value: 10, isSkipBo: false },
    ];

    const view = serializeClientGameView({ gameState: state, room: room(), viewerSeatIndex: 0 });

    expect(view.players[0].stockPile).toEqual(state.players[0].stockPile);
    expect(view.players[1].stockPile).toEqual([HIDDEN_CARD, HIDDEN_CARD, state.players[1].stockPile[2]]);
  });

  it('rotates multiplayer seats into a viewer-relative order and exposes room metadata', () => {
    const state = initialGameState({ playerCount: 4 });
    state.players = state.players.map((player, playerIndex) => ({
      ...player,
      isAI: false,
      name: resolvePlayerName(playerIndex === 2 ? 'Camille' : undefined, playerIndex),
      seatIndex: playerIndex,
    }));

    const view = serializeClientGameView({
      gameState: state,
      room: room({
        connectedSeats: [0, 2, 3],
        currentSeatIndex: 2,
        seatCapacity: 4,
        status: 'WAITING',
        version: 3,
      }),
      viewerSeatIndex: 2,
    });

    expect(view.players).toHaveLength(4);
    // The viewer sorts to players[0]; `name` is the only display-name channel.
    expect(view.players[0].seatIndex).toBe(2);
    expect(view.players[0].name).toBe('Camille');
    expect(view.players[1].seatIndex).toBe(3);
    expect(view.players[1].name).toBe('Joueur 4');
    expect(view.players[2].seatIndex).toBe(0);
    expect(view.room.hostSeatIndex).toBe(0);
    expect(view.room.seatCapacity).toBe(4);
    expect(view.room.currentSeatIndex).toBe(2);
    expect(view.message).toEqual({ code: 'WAITING_FOR_START' });
  });

  it('marks every online seat as human whatever the source state said', () => {
    // isAI used to be set from the rendering role, which is what announced a
    // human opponent as the AI player. Online rooms have no AI seats.
    const state = initialGameState();

    const view = serializeClientGameView({ gameState: state, room: room(), viewerSeatIndex: 0 });

    expect(state.players[1].isAI).toBe(true);
    expect(view.players.map((player) => player.isAI)).toEqual([false, false]);
  });

  it('carries the room summary through untouched', () => {
    // The serializer no longer rebuilds the summary field by field, which is
    // what let the optimistic path drop four of them. Every field the caller
    // states has to arrive intact, including the ones nothing here reads.
    const given = room({
      connectedSeats: [0],
      currentSeatIndex: 1,
      disconnectedSeats: [{ seatIndex: 1, disconnectedAt: '2026-04-04T11:59:00.000Z' }],
      lobbySeats: [{ seatIndex: 0, readyState: 'ready', displayName: 'Camille' }],
    });

    const view = serializeClientGameView({ gameState: initialGameState(), room: given, viewerSeatIndex: 0 });

    expect(view.room).toEqual(given);
  });
});
