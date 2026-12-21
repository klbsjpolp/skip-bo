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

import { logRealtime, setRealtimeLogContext } from '@/monitoring/realtimeLog';

describe('logRealtime', () => {
  beforeEach(() => {
    loggerInfo.mockClear();
    loggerWarn.mockClear();
    addBreadcrumb.mockClear();
    setRealtimeLogContext(null);
  });

  it('sends a log and a breadcrumb carrying the session context', () => {
    setRealtimeLogContext({ roomCode: 'KMP', seatIndex: 2, isHost: false });
    logRealtime('socket.close', { code: 1006, reason: undefined });

    expect(loggerInfo).toHaveBeenCalledWith('realtime.socket.close', {
      roomCode: 'KMP',
      seatIndex: 2,
      isHost: false,
      code: 1006,
    });
    expect(addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'realtime', message: 'realtime.socket.close', level: 'info' }),
    );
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
