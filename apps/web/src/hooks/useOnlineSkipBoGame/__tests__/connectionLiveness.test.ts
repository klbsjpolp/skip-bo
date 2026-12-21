import { describe, expect, it, vi } from 'vitest';

import {
  createEchoWatchdog,
  RESUME_RECONNECT_THRESHOLD_MS,
  shouldReconnectOnResume,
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
