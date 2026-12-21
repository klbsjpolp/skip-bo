import { beforeEach, describe, expect, it, vi } from 'vitest';

const loggerInfo = vi.fn();
const loggerWarn = vi.fn();
const addBreadcrumb = vi.fn();

vi.mock('@sentry/react', () => ({
  logger: {
    info: (...args: unknown[]) => loggerInfo(...args),
    warn: (...args: unknown[]) => loggerWarn(...args),
  },
  addBreadcrumb: (...args: unknown[]) => addBreadcrumb(...args),
}));

import { logRealtime, roomRefOf, setRealtimeLogContext } from '@/monitoring/realtimeLog';

const ROOM = { roomCode: 'KMP', expiresAt: '2099-01-01T00:00:00.000Z' };

describe('logRealtime', () => {
  beforeEach(() => {
    loggerInfo.mockClear();
    loggerWarn.mockClear();
    addBreadcrumb.mockClear();
    setRealtimeLogContext(null);
  });

  it('sends a log and a breadcrumb carrying the session context', () => {
    setRealtimeLogContext({ room: ROOM, seatIndex: 2, isHost: false });
    logRealtime('socket.close', { code: 1006, reason: undefined });

    expect(loggerInfo).toHaveBeenCalledWith('realtime.socket.close', {
      roomRef: roomRefOf(ROOM),
      seatIndex: 2,
      isHost: false,
      code: 1006,
    });
    expect(addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'realtime', message: 'realtime.socket.close', level: 'info' }),
    );
  });

  it('never sends the room code, only a digest of it', () => {
    setRealtimeLogContext({ room: ROOM, seatIndex: 1, isHost: false });
    logRealtime('room.joined', { roomCode: 'KMP' });

    const [, data] = loggerInfo.mock.calls[0] as [string, Record<string, unknown>];
    expect(data).toEqual({ roomRef: roomRefOf(ROOM), seatIndex: 1, isHost: false });
    expect(JSON.stringify(data)).not.toContain('KMP');
    expect(roomRefOf(ROOM)).toMatch(/^[0-9a-f]{8}$/);
    expect(roomRefOf({ ...ROOM, roomCode: ' kmp ' })).toBe(roomRefOf(ROOM));
    expect(roomRefOf({ ...ROOM, expiresAt: '2099-01-01T00:00:00.001Z' })).not.toBe(roomRefOf(ROOM));
  });

  it('logs warnings at warning level', () => {
    logRealtime('move.echo-timeout', {}, 'warn');

    expect(loggerWarn).toHaveBeenCalledWith('realtime.move.echo-timeout', {});
    expect(addBreadcrumb).toHaveBeenCalledWith(expect.objectContaining({ level: 'warning' }));
  });

  it('never throws when telemetry fails', () => {
    loggerInfo.mockImplementationOnce(() => {
      throw new Error('boom');
    });

    expect(() => logRealtime('socket.open')).not.toThrow();
  });
});
