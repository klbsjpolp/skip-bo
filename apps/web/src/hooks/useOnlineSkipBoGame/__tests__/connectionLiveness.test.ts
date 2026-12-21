import { describe, expect, it, vi } from 'vitest';

import {
  isHostAway,
  RESYNC_RETRY_MAX_MS,
  RESYNC_RETRY_MS,
  resyncRetryDelay,
  createEchoWatchdog,
  RESUME_RECONNECT_THRESHOLD_MS,
  shouldReconnectOnResume,
  snapshotIsNewer,
  socketAnsweredProbe,
} from '@/hooks/useOnlineSkipBoGame/connectionLiveness';

describe('shouldReconnectOnResume', () => {
  it('reconnects only after the page was hidden long enough', () => {
    expect(shouldReconnectOnResume(null, 100_000)).toBe(false);
    expect(shouldReconnectOnResume(100_000, 100_000 + RESUME_RECONNECT_THRESHOLD_MS - 1)).toBe(false);
    expect(shouldReconnectOnResume(100_000, 100_000 + RESUME_RECONNECT_THRESHOLD_MS)).toBe(true);
  });
});

describe('createEchoWatchdog', () => {
  const setup = () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();
    const watchdog = createEchoWatchdog(onTimeout, 1_000);
    return { onTimeout, watchdog };
  };

  it('fires once when no echo comes back in time', () => {
    const { onTimeout, watchdog } = setup();
    watchdog.arm();
    vi.advanceTimersByTime(999);
    expect(onTimeout).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5_000);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('keeps the first deadline when more moves go out', () => {
    const { onTimeout, watchdog } = setup();
    watchdog.arm();
    vi.advanceTimersByTime(600);
    watchdog.arm();
    vi.advanceTimersByTime(400);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('stops once nothing is owed, and waits afresh while echoes are still owed', () => {
    const { onTimeout, watchdog } = setup();
    watchdog.arm();
    vi.advanceTimersByTime(800);
    watchdog.settle(true);
    vi.advanceTimersByTime(800);
    expect(onTimeout).not.toHaveBeenCalled();
    watchdog.settle(false);
    vi.advanceTimersByTime(5_000);
    expect(onTimeout).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('can be cleared', () => {
    const { onTimeout, watchdog } = setup();
    watchdog.arm();
    watchdog.clear();
    vi.advanceTimersByTime(5_000);
    expect(onTimeout).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe('socketAnsweredProbe', () => {
  it('counts only what came in once the probe started', () => {
    expect(socketAnsweredProbe(3, 3)).toBe(false);
    expect(socketAnsweredProbe(4, 3)).toBe(true);
  });
});

describe('snapshotIsNewer', () => {
  it('prefers the game in memory unless the snapshot has seen more moves', () => {
    expect(snapshotIsNewer(4, 5)).toBe(true);
    expect(snapshotIsNewer(5, 5)).toBe(false);
    expect(snapshotIsNewer(6, 5)).toBe(false);
    // Snapshots from before the count existed.
    expect(snapshotIsNewer(0, undefined)).toBe(false);
  });
});

describe('resyncRetryDelay', () => {
  it('doubles from the first delay up to the cap', () => {
    expect(resyncRetryDelay(0)).toBe(RESYNC_RETRY_MS);
    expect(resyncRetryDelay(1)).toBe(RESYNC_RETRY_MS * 2);
    expect(resyncRetryDelay(10)).toBe(RESYNC_RETRY_MAX_MS);
  });
});

describe('isHostAway', () => {
  const room = { status: 'ACTIVE', connectedSeats: [1, 2], hostSeatIndex: 0 };

  it('is true for a guest whose running game has lost its host', () => {
    expect(isHostAway(room, false)).toBe(true);
  });

  it('is false for the host, with the host connected, outside a running game, or with no room', () => {
    expect(isHostAway(room, true)).toBe(false);
    expect(isHostAway({ ...room, connectedSeats: [0, 1] }, false)).toBe(false);
    expect(isHostAway({ ...room, status: 'WAITING' }, false)).toBe(false);
    expect(isHostAway(null, false)).toBe(false);
  });
});
