import type { DisconnectedSeatInfo } from '@klbsjpolp/realtime-core';

import { DISCONNECT_GRACE_MS } from '@/config/timing';

export interface SeatDisconnectState {
  /** The relay's grace period is over: the seat has left the game. */
  expired: boolean;
  /** Time left before the seat is dropped, as `m:ss`. */
  remaining: string;
}

const formatRemaining = (remainingMs: number): string => {
  if (remainingMs <= 0) return '0:00';
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

/** Where a disconnected seat stands in the relay's grace period at `now`. */
export const describeSeatDisconnect = (disconnectedAt: string, now: number): SeatDisconnectState => {
  const remainingMs = DISCONNECT_GRACE_MS - (now - new Date(disconnectedAt).getTime());
  return { expired: remainingMs <= 0, remaining: formatRemaining(remainingMs) };
};

/**
 * When the seat a board player sits in lost its connection, or undefined.
 * Board players are viewer-relative; the relay reports abstract seats, which
 * every online player carries as `seatIndex`.
 */
export const findSeatDisconnect = (
  disconnectedSeats: DisconnectedSeatInfo[] | undefined,
  seatIndex: number | undefined,
): string | undefined =>
  seatIndex === undefined
    ? undefined
    : disconnectedSeats?.find((entry) => entry.seatIndex === seatIndex)?.disconnectedAt;
