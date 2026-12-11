import type { CreateRoomResponse, LobbyReadyState, LobbySeatInfo, RoomSummary } from '@klbsjpolp/realtime-core';

import type { ConnectionStatus } from './types';

/**
 * Online rematch (« Revanche »), client side.
 *
 * The relay closes a room for good on `endGame`, so a rematch is played in a new
 * room. When the game ends the host provisions that room and announces its code
 * (`createRematchEvent` in skipbo-runtime) before releasing `endGame`. Each
 * player then accepts by tapping « Revanche »: the host moves into the room it
 * already holds a seat in, guests join it by code. Everyone who accepts is
 * readied automatically, and the host starts as soon as every player of the
 * previous game is back and ready (or earlier, by hand, with whoever is ready).
 */

/** A rematch room the local player can move into. */
export interface RematchOffer {
  roomCode: string;
  /**
   * Host only: the seat-0 session of the room it provisioned. Guests get
   * `null` and join the room by code.
   */
  session: CreateRoomResponse | null;
  /**
   * Whether the other seats were told about the room. A host whose room came
   * back too late (after `endGame` closed the relay) still reuses the room for
   * a fresh game, but it is not a rematch anyone else knows about.
   */
  announced: boolean;
}

/** What the next screen needs to know when it was entered through « Revanche ». */
export interface RematchContext {
  /** Number of players in the previous game: the host auto-starts once that many are ready. */
  expectedPlayerCount: number;
}

/** The request App receives when the local player accepts a rematch. */
export interface RematchAcceptance extends RematchOffer {
  expectedPlayerCount: number;
}

export interface RematchProvisionerOptions {
  /** Creates the rematch room (HTTP `POST /rooms`). */
  createRoom: () => Promise<CreateRoomResponse>;
  /** Whether the relay is still open, i.e. `endGame` has not gone out yet. */
  canAnnounce: () => boolean;
  /** Relays the rematch event; returns false when the socket could not send it. */
  announce: (roomCode: string) => boolean;
  /** The room is ready for the local (host) player. */
  onOffer: (offer: RematchOffer) => void;
  /** Provisioning is over, whatever the outcome: `endGame` may now be released. */
  onSettled: () => void;
}

export interface RematchProvisioner {
  /** Provision the rematch room. Idempotent: only the first call does anything. */
  start: () => Promise<void>;
}

/**
 * Host side: provision the rematch room once per game and announce it while
 * the relay is still open. A failure only means no rematch is offered — the
 * end of the game itself must never depend on it.
 */
export const createRematchProvisioner = ({
  announce,
  canAnnounce,
  createRoom,
  onOffer,
  onSettled,
}: RematchProvisionerOptions): RematchProvisioner => {
  let started = false;

  return {
    start: async () => {
      if (started) return;
      started = true;

      try {
        const session = await createRoom();
        const announced = canAnnounce() && announce(session.roomCode);
        onOffer({ roomCode: session.roomCode, session, announced });
      } catch (error) {
        console.warn('Failed to provision the rematch room:', error);
      } finally {
        onSettled();
      }
    },
  };
};

/** Connected seats whose lobby state is ready. */
export const countReadySeats = (connectedSeats: number[], lobbySeats: LobbySeatInfo[]): number =>
  connectedSeats.filter((seatIndex) => lobbySeats.find((seat) => seat.seatIndex === seatIndex)?.readyState === 'ready')
    .length;

/**
 * A guest can reach the rematch room before the host taps « Revanche » — or
 * the host may never come. Only the host can start, so say so.
 */
export const isWaitingForRematchHost = (isHost: boolean, connectedSeats: number[], hostSeatIndex: number): boolean =>
  !isHost && !connectedSeats.includes(hostSeatIndex);

export interface RematchProgressInput {
  connectedSeats: number[];
  hostSeatIndex: number;
  isHost: boolean;
  lobbySeats: LobbySeatInfo[];
  /** Players of the previous game, or `null` outside a rematch lobby. */
  rematchPlayerCount: number | null;
}

/**
 * The lobby's rematch progress in words, for a screen reader: how many players
 * are ready and, for a guest, that only the absent host can start. Empty
 * outside a rematch lobby.
 */
export const describeRematchProgress = ({
  connectedSeats,
  hostSeatIndex,
  isHost,
  lobbySeats,
  rematchPlayerCount,
}: RematchProgressInput): string => {
  if (rematchPlayerCount === null) {
    return '';
  }

  const progress = `Revanche : ${countReadySeats(connectedSeats, lobbySeats)}/${rematchPlayerCount} joueurs prêts.`;

  return isWaitingForRematchHost(isHost, connectedSeats, hostSeatIndex)
    ? `${progress} En attente de l’hôte : seul l’hôte peut lancer la revanche.`
    : progress;
};

export interface AutoStartRematchInput {
  canStartGame: boolean;
  connectedSeats: number[];
  expectedPlayerCount: number;
  lobbySeats: LobbySeatInfo[];
  roomStatus: RoomSummary['status'];
}

/**
 * The host starts a rematch on its own once every player of the previous game
 * is back in the room and ready. `canStartGame` already requires the local
 * seat to be the host, the room to be WAITING, and every connected seat ready.
 */
export const shouldAutoStartRematch = ({
  canStartGame,
  connectedSeats,
  expectedPlayerCount,
  lobbySeats,
  roomStatus,
}: AutoStartRematchInput): boolean =>
  canStartGame &&
  roomStatus === 'WAITING' &&
  countReadySeats(connectedSeats, lobbySeats) >= Math.max(2, expectedPlayerCount);

export interface AutoReadyRematchInput {
  connectionStatus: ConnectionStatus;
  lobbySeats: LobbySeatInfo[];
  myReadyState: LobbyReadyState;
  mySeatIndex: number;
  roomStatus: RoomSummary['status'];
}

/**
 * Tapping « Revanche » is the acceptance: the player is readied as soon as the
 * room's presence lists their seat. Only from `never-ready`, so a player who
 * then backs out with « Je ne suis pas prêt » is not readied again.
 */
export const shouldAutoReadyForRematch = ({
  connectionStatus,
  lobbySeats,
  myReadyState,
  mySeatIndex,
  roomStatus,
}: AutoReadyRematchInput): boolean =>
  connectionStatus === 'connected' &&
  roomStatus === 'WAITING' &&
  myReadyState === 'never-ready' &&
  lobbySeats.some((seat) => seat.seatIndex === mySeatIndex);

/** Text of the end-of-game button: « Revanche » only for a rematch the other seats know about. */
export const getReplayLabel = (offer: RematchOffer | null): string => (offer?.announced ? 'Revanche' : 'Rejouer');

/**
 * The offer usable from the end-of-game screen. It is held back until the room
 * is FINISHED: before that, the host may still owe the guests the final stats
 * and `endGame`, which leaving the room would cut off.
 */
export const selectUsableRematchOffer = (
  offer: RematchOffer | null,
  roomStatus: RoomSummary['status'],
): RematchOffer | null => (roomStatus === 'FINISHED' ? offer : null);
