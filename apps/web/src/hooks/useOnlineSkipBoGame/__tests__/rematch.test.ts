import { describe, expect, it, vi } from 'vitest';

import type { CreateRoomResponse, LobbySeatInfo } from '@klbsjpolp/realtime-core';

import {
  describeRematchProgress,
  countReadySeats,
  isWaitingForRematchHost,
  createRematchProvisioner,
  getReplayLabel,
  selectUsableRematchOffer,
  shouldAutoReadyForRematch,
  shouldAutoStartRematch,
  type RematchOffer,
} from '@/hooks/useOnlineSkipBoGame/rematch';

const session: CreateRoomResponse = {
  expiresAt: '2026-12-12T00:00:00.000Z',
  hostSeatIndex: 0,
  roomCode: 'KMP',
  seatCapacity: 4,
  seatIndex: 0,
  seatToken: 'token',
  wsUrl: 'ws://relay.test/ws',
};

const setupProvisioner = (overrides: Partial<Parameters<typeof createRematchProvisioner>[0]> = {}) => {
  const options = {
    announce: vi.fn().mockReturnValue(true),
    canAnnounce: vi.fn().mockReturnValue(true),
    createRoom: vi.fn().mockResolvedValue(session),
    onOffer: vi.fn(),
    onSettled: vi.fn(),
    ...overrides,
  };
  return { options, provisioner: createRematchProvisioner(options) };
};

describe('createRematchProvisioner', () => {
  it('creates the room, announces it, then releases endGame', async () => {
    const { options, provisioner } = setupProvisioner();

    await provisioner.start();

    expect(options.announce).toHaveBeenCalledWith('KMP');
    expect(options.onOffer).toHaveBeenCalledWith({ roomCode: 'KMP', session, announced: true });
    expect(options.onSettled).toHaveBeenCalledTimes(1);
    expect(vi.mocked(options.announce).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(options.onSettled).mock.invocationCallOrder[0],
    );
  });

  it('provisions only once per game', async () => {
    const { options, provisioner } = setupProvisioner();

    await Promise.all([provisioner.start(), provisioner.start()]);
    await provisioner.start();

    expect(options.createRoom).toHaveBeenCalledTimes(1);
  });

  it('keeps the room for the host but announces nothing once the relay closed', async () => {
    const { options, provisioner } = setupProvisioner({ canAnnounce: vi.fn().mockReturnValue(false) });

    await provisioner.start();

    expect(options.announce).not.toHaveBeenCalled();
    expect(options.onOffer).toHaveBeenCalledWith({ roomCode: 'KMP', session, announced: false });
    expect(options.onSettled).toHaveBeenCalledTimes(1);
  });

  it('marks the offer unannounced when the socket could not send it', async () => {
    const { options, provisioner } = setupProvisioner({ announce: vi.fn().mockReturnValue(false) });

    await provisioner.start();

    expect(options.onOffer).toHaveBeenCalledWith(expect.objectContaining({ announced: false }));
  });

  it('settles without an offer when the room cannot be created', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { options, provisioner } = setupProvisioner({ createRoom: vi.fn().mockRejectedValue(new Error('down')) });

    await provisioner.start();

    expect(options.onOffer).not.toHaveBeenCalled();
    expect(options.onSettled).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

const ready = (seatIndex: number): LobbySeatInfo => ({ seatIndex, readyState: 'ready', displayName: `P${seatIndex}` });
const notReady = (seatIndex: number): LobbySeatInfo => ({ seatIndex, readyState: 'never-ready', displayName: null });

describe('countReadySeats', () => {
  it('counts connected seats that are ready', () => {
    expect(countReadySeats([0, 1, 2], [ready(0), notReady(1), ready(2), ready(3)])).toBe(2);
    expect(countReadySeats([], [ready(0)])).toBe(0);
  });
});

describe('shouldAutoStartRematch', () => {
  const base = {
    canStartGame: true,
    connectedSeats: [0, 1, 2],
    expectedPlayerCount: 3,
    lobbySeats: [ready(0), ready(1), ready(2)],
    roomStatus: 'WAITING' as const,
  };

  it('starts once every previous player is back and ready', () => {
    expect(shouldAutoStartRematch(base)).toBe(true);
  });

  it('waits for a missing player', () => {
    expect(shouldAutoStartRematch({ ...base, connectedSeats: [0, 1], lobbySeats: [ready(0), ready(1)] })).toBe(false);
  });

  it('never starts when the host could not start by hand', () => {
    expect(shouldAutoStartRematch({ ...base, canStartGame: false })).toBe(false);
    expect(shouldAutoStartRematch({ ...base, roomStatus: 'ACTIVE' })).toBe(false);
  });

  it('needs at least two players whatever the previous count', () => {
    expect(
      shouldAutoStartRematch({ ...base, connectedSeats: [0], lobbySeats: [ready(0)], expectedPlayerCount: 1 }),
    ).toBe(false);
  });
});

describe('end-of-game replay button', () => {
  const offer: RematchOffer = { roomCode: 'KMP', session: null, announced: true };

  it('says « Revanche » only for an announced rematch', () => {
    expect(getReplayLabel(offer)).toBe('Revanche');
    expect(getReplayLabel({ ...offer, announced: false })).toBe('Rejouer');
    expect(getReplayLabel(null)).toBe('Rejouer');
  });

  it('holds the offer back until the room is finished', () => {
    expect(selectUsableRematchOffer(offer, 'ACTIVE')).toBeNull();
    expect(selectUsableRematchOffer(offer, 'FINISHED')).toBe(offer);
    expect(selectUsableRematchOffer(null, 'FINISHED')).toBeNull();
  });
});

describe('shouldAutoReadyForRematch', () => {
  const base = {
    connectionStatus: 'connected' as const,
    lobbySeats: [notReady(0), notReady(1)],
    myReadyState: 'never-ready' as const,
    mySeatIndex: 1,
    roomStatus: 'WAITING' as const,
  };

  it('readies a player who just accepted, once presence lists their seat', () => {
    expect(shouldAutoReadyForRematch(base)).toBe(true);
    expect(shouldAutoReadyForRematch({ ...base, lobbySeats: [notReady(0)] })).toBe(false);
  });

  it('waits for the connection and the lobby', () => {
    expect(shouldAutoReadyForRematch({ ...base, connectionStatus: 'connecting' })).toBe(false);
    expect(shouldAutoReadyForRematch({ ...base, roomStatus: 'ACTIVE' })).toBe(false);
  });

  it('respects a player who backed out', () => {
    expect(shouldAutoReadyForRematch({ ...base, myReadyState: 'unready' })).toBe(false);
    expect(shouldAutoReadyForRematch({ ...base, myReadyState: 'ready' })).toBe(false);
  });
});

describe('isWaitingForRematchHost', () => {
  it('is true only for a guest whose host seat is not connected', () => {
    expect(isWaitingForRematchHost(false, [1, 2], 0)).toBe(true);
    expect(isWaitingForRematchHost(false, [0, 1], 0)).toBe(false);
    expect(isWaitingForRematchHost(true, [0], 0)).toBe(false);
  });
});

describe('describeRematchProgress', () => {
  const lobbySeats = [
    { seatIndex: 0, readyState: 'ready' as const, displayName: 'Hôte' },
    { seatIndex: 1, readyState: 'ready' as const, displayName: 'Invité' },
    { seatIndex: 2, readyState: 'never-ready' as const, displayName: null },
  ];

  it('is empty outside a rematch lobby', () => {
    expect(
      describeRematchProgress({
        connectedSeats: [0, 1],
        hostSeatIndex: 0,
        isHost: true,
        lobbySeats,
        rematchPlayerCount: null,
      }),
    ).toBe('');
  });

  it('counts the ready players and tells a guest the host is missing', () => {
    expect(
      describeRematchProgress({
        connectedSeats: [0, 1, 2],
        hostSeatIndex: 0,
        isHost: true,
        lobbySeats,
        rematchPlayerCount: 3,
      }),
    ).toBe('Revanche : 2/3 joueurs prêts.');
    expect(
      describeRematchProgress({
        connectedSeats: [1, 2],
        hostSeatIndex: 0,
        isHost: false,
        lobbySeats,
        rematchPlayerCount: 3,
      }),
    ).toBe('Revanche : 1/3 joueurs prêts. En attente de l’hôte : seul l’hôte peut lancer la revanche.');
  });
});
