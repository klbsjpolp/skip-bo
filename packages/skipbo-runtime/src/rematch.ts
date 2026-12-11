import { isValidRoomCode, normalizeRoomCode } from '@klbsjpolp/realtime-core';
import { z } from 'zod';

/**
 * Online rematch (« Revanche ») invitation.
 *
 * The relay protocol cannot restart a game in a FINISHED room: `endGame` closes
 * the relay for good (every later `relay` is rejected with 409). A rematch
 * therefore happens in a brand-new room. The host provisions that room when the
 * game ends and announces its code to the other seats with this opaque event —
 * `relay { kind: 'event', payload: { rematch: { roomCode } } }` — sent before
 * the deferred `endGame`, while the relay is still open. Guests that accept
 * join the announced room by code; no protocol change is involved.
 */
export interface RematchInvite {
  roomCode: string;
}

export interface RematchEventPayload {
  rematch: RematchInvite;
}

const roomCodeSchema = z
  .string()
  .transform(normalizeRoomCode)
  .refine(isValidRoomCode, { message: 'Invalid room code' });

export const rematchEventSchema = z.object({
  rematch: z.object({ roomCode: roomCodeSchema }),
});

/** Builds the relay `event` payload announcing the rematch room. */
export const createRematchEvent = (roomCode: string): RematchEventPayload => {
  const normalizedRoomCode = normalizeRoomCode(roomCode);
  if (!isValidRoomCode(normalizedRoomCode)) {
    throw new Error(`Invalid rematch room code: ${roomCode}`);
  }
  return { rematch: { roomCode: normalizedRoomCode } };
};

/**
 * Reads a rematch invitation out of a relayed `event` payload. Returns `null`
 * for any other event (stats, resync, debug move) or a malformed invitation.
 */
export const parseRematchEvent = (payload: unknown): RematchInvite | null => {
  const result = rematchEventSchema.safeParse(payload);
  return result.success ? { roomCode: result.data.rematch.roomCode } : null;
};
