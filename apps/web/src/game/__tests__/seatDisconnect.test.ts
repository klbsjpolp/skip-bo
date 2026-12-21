import { describe, expect, test } from 'vitest';

import { DISCONNECT_GRACE_MS } from '@/config/timing';
import { describeSeatDisconnect, findSeatDisconnect } from '@/game/seatDisconnect';

const at = '2026-01-01T00:00:00.000Z';
const start = new Date(at).getTime();

describe('describeSeatDisconnect', () => {
  test('counts down the grace period in m:ss, rounding up', () => {
    expect(describeSeatDisconnect(at, start)).toEqual({ expired: false, remaining: '5:00' });
    expect(describeSeatDisconnect(at, start + 1)).toEqual({ expired: false, remaining: '5:00' });
    expect(describeSeatDisconnect(at, start + DISCONNECT_GRACE_MS - 61_000)).toEqual({
      expired: false,
      remaining: '1:01',
    });
  });

  test('is expired once the grace period is over', () => {
    expect(describeSeatDisconnect(at, start + DISCONNECT_GRACE_MS)).toEqual({ expired: true, remaining: '0:00' });
    expect(describeSeatDisconnect(at, start + DISCONNECT_GRACE_MS + 5000).expired).toBe(true);
  });
});

describe('findSeatDisconnect', () => {
  const seats = [{ seatIndex: 2, disconnectedAt: at }];

  test('matches on the abstract seat index', () => {
    expect(findSeatDisconnect(seats, 2)).toBe(at);
    expect(findSeatDisconnect(seats, 1)).toBeUndefined();
  });

  test('finds nothing without a seat index or a list', () => {
    expect(findSeatDisconnect(seats, undefined)).toBeUndefined();
    expect(findSeatDisconnect(undefined, 2)).toBeUndefined();
  });
});
