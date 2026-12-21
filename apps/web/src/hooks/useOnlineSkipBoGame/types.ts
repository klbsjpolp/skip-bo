import type { GameState } from '@skipbo/game-core';
import type { HostRoomMeta } from '@skipbo/skipbo-runtime';
import type { RoomSummary } from '@klbsjpolp/realtime-core';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected';

/** Opaque blob the host stores on the server for its own reconnection. */
export interface HostSnapshotPayload {
  state: GameState;
  activeSeatIndices: number[];
  /**
   * How many moves the host has applied to `state`. Opaque to the relay; lets
   * a reconnecting host tell whether the stored snapshot is newer than the game
   * it holds in memory (another tab of the same seat played on meanwhile).
   * Absent from snapshots written before it existed: read as 0.
   */
  moveCount?: number;
}

/**
 * Why this seat was taken out of the room: the host closed the lobby, kicked
 * this seat, or the relay refused the stored seat (room gone or seat revoked).
 */
export type LobbyRemovalReason = 'host-left' | 'kicked' | 'seat-lost' | 'other-tab';

export const toRoomMeta = (room: RoomSummary): HostRoomMeta => ({
  connectedSeats: room.connectedSeats,
  disconnectedSeats: room.disconnectedSeats,
  expiresAt: room.expiresAt,
  hostSeatIndex: room.hostSeatIndex,
  lobbySeats: room.lobbySeats,
  roomCode: room.roomCode,
  seatCapacity: room.seatCapacity,
  status: room.status,
  version: room.version,
});
