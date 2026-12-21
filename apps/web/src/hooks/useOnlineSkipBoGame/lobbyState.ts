import type {
  CreateRoomResponse,
  DisconnectedSeatInfo,
  LobbyReadyState,
  LobbySeatInfo,
  RoomSummary,
} from '@klbsjpolp/realtime-core';
import type { ClientGameView } from '@skipbo/skipbo-runtime';

export interface SeatDisplayInfo {
  displayName: string;
  seatIndex: number;
}

export interface LobbyState {
  canStartGame: boolean;
  connectedSeats: number[];
  disconnectedSeats: DisconnectedSeatInfo[];
  hostSeatIndex: number;
  isLocalHost: boolean;
  lobbySeats: LobbySeatInfo[];
  myReadyState: LobbyReadyState;
  playersBySeatIndex: Record<number, SeatDisplayInfo>;
  roomCode: string;
  roomStatus: RoomSummary['status'];
  seatCapacity: number;
}

/**
 * Pick the room summary to render from. The game view wins when present; a
 * `presence`-derived summary fills in during WAITING (there is no view yet).
 * A summary left over from a previous room — session changed before the new
 * room's first presence arrived — is ignored.
 */
export const selectRoomSummary = (
  view: ClientGameView | null,
  roomSummary: RoomSummary | null,
  session: CreateRoomResponse | null,
): RoomSummary | null => view?.room ?? (roomSummary && roomSummary.roomCode === session?.roomCode ? roomSummary : null);

/**
 * Seat -> display name, preferring the in-game player list and falling back to
 * the lobby seats (which is all there is before the game starts).
 */
export const collectSeatDisplayNames = (
  view: ClientGameView | null,
  room: RoomSummary | null,
): Record<number, SeatDisplayInfo> => {
  const playersBySeatIndex: Record<number, SeatDisplayInfo> = {};

  view?.players.forEach((player) => {
    // `name` is the view's only display-name channel. A seat without one falls
    // through to the lobby seats below, which is the pre-game source anyway.
    if (typeof player.seatIndex === 'number' && player.name) {
      playersBySeatIndex[player.seatIndex] = { displayName: player.name, seatIndex: player.seatIndex };
    }
  });
  room?.lobbySeats.forEach((seat) => {
    if (!playersBySeatIndex[seat.seatIndex] && seat.displayName) {
      playersBySeatIndex[seat.seatIndex] = { displayName: seat.displayName, seatIndex: seat.seatIndex };
    }
  });

  return playersBySeatIndex;
};

/**
 * Seats the relay reports absent that have no live connection. A seat listed as
 * both connected and disconnected is present: the relay marks a seat absent when
 * any of its connections closes, and API Gateway can deliver the old socket's
 * `$disconnect` minutes after the player reconnected on a new one (network
 * change, phone woken up). The live socket keeps receiving moves, so trusting
 * the mark would show « absent » for a player who is still playing.
 */
export const selectAbsentSeats = (room: RoomSummary | null): DisconnectedSeatInfo[] => {
  const disconnectedSeats = room?.disconnectedSeats ?? [];
  if (disconnectedSeats.length === 0) return disconnectedSeats;
  const connected = new Set(room?.connectedSeats ?? []);
  return disconnectedSeats.filter((entry) => !connected.has(entry.seatIndex));
};

/** The host may start once the room is still WAITING and every connected seat is ready. */
export interface LobbySeatEntry {
  seatIndex: number;
  /** `false` for a seat reserved by a join that never connected, or that dropped. */
  connected: boolean;
}

/**
 * The other seats to list in the lobby: every connected seat and every seat
 * still reserved without a connection. The relay counts reserved seats against
 * the room's capacity, so a reserved seat that never connects (a player whose
 * page reloaded and joined again) fills the room. Hiding it left nobody able to
 * see — or kick — what was keeping the last player out.
 */
export const listLobbySeats = (
  seatCapacity: number,
  mySeatIndex: number,
  connectedSeats: number[],
  lobbySeats: Pick<LobbySeatInfo, 'seatIndex'>[],
): LobbySeatEntry[] =>
  Array.from({ length: seatCapacity }, (_, seatIndex) => seatIndex).flatMap((seatIndex) => {
    if (seatIndex === mySeatIndex) return [];
    const connected = connectedSeats.includes(seatIndex);
    const reserved = lobbySeats.some((seat) => seat.seatIndex === seatIndex);
    return connected || reserved ? [{ seatIndex, connected }] : [];
  });

export const canStartGame = (
  isLocalHost: boolean,
  roomStatus: RoomSummary['status'],
  connectedSeats: number[],
  lobbySeats: LobbySeatInfo[],
): boolean =>
  isLocalHost &&
  roomStatus === 'WAITING' &&
  connectedSeats.length >= 2 &&
  connectedSeats.every((seatIndex) => lobbySeats.find((s) => s.seatIndex === seatIndex)?.readyState === 'ready');

/**
 * Everything the lobby UI reads, derived from the latest view / presence
 * summary / session. Pure: same inputs, same output.
 */
export const deriveLobbyState = (
  view: ClientGameView | null,
  roomSummary: RoomSummary | null,
  session: CreateRoomResponse | null,
): LobbyState => {
  const room = selectRoomSummary(view, roomSummary, session);

  const hostSeatIndex = room?.hostSeatIndex ?? session?.hostSeatIndex ?? 0;
  const connectedSeats = room?.connectedSeats ?? [];
  const lobbySeats: LobbySeatInfo[] = room?.lobbySeats ?? [];
  const roomStatus = room?.status ?? 'WAITING';
  const isLocalHost = session?.seatIndex === hostSeatIndex;

  return {
    canStartGame: canStartGame(isLocalHost, roomStatus, connectedSeats, lobbySeats),
    connectedSeats,
    disconnectedSeats: selectAbsentSeats(room),
    hostSeatIndex,
    isLocalHost,
    lobbySeats,
    myReadyState: lobbySeats.find((s) => s.seatIndex === session?.seatIndex)?.readyState ?? 'never-ready',
    playersBySeatIndex: collectSeatDisplayNames(view, room),
    roomCode: room?.roomCode ?? session?.roomCode ?? '',
    roomStatus,
    seatCapacity: room?.seatCapacity ?? session?.seatCapacity ?? 4,
  };
};
