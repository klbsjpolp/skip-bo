import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { SeatDisconnectBadge } from '@/components/SeatDisconnectBadge';
import { DISCONNECT_GRACE_MS } from '@/config/timing';

afterEach(() => {
  vi.useRealTimers();
});

describe('SeatDisconnectBadge', () => {
  test('ticks the countdown every second and says when the seat has left', () => {
    vi.useFakeTimers();
    const start = new Date('2026-01-01T00:00:00.000Z');
    vi.setSystemTime(start);
    render(<SeatDisconnectBadge disconnectedAt={start.toISOString()} />);

    const badge = screen.getByTestId('seat-disconnect-badge');
    expect(badge.textContent).toBe('5:00');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(badge.textContent).toBe('4:58');

    act(() => {
      vi.advanceTimersByTime(DISCONNECT_GRACE_MS);
    });
    expect(badge.getAttribute('data-expired')).toBe('true');
    expect(badge.getAttribute('aria-label')).toBe('A quitté la partie');
    expect(badge.textContent).toBe('—');
  });
});
