/**
 * Detecting a connection that died without telling anyone.
 *
 * On cellular — worse, through a phone's hotspot — a WebSocket can die without
 * a `close` event: iOS freezes a backgrounded page, the carrier's NAT drops the
 * mapping, and the socket still reads `OPEN`. Its sends then go nowhere. The
 * relay answers no ping, so the client cannot probe it; it watches for the
 * replies a live connection must produce instead, and reconnects (which also
 * asks the host for a fresh view) when one fails to come.
 */

/** Reconnect when the page comes back after being hidden at least this long. */
export const RESUME_RECONNECT_THRESHOLD_MS = 5_000;

/**
 * Whether a page coming back to the foreground should drop its socket and
 * reconnect. `hiddenAt` is when it was hidden, `null` if it never was.
 */
export const shouldReconnectOnResume = (
  hiddenAt: number | null,
  now: number,
  thresholdMs: number = RESUME_RECONNECT_THRESHOLD_MS,
): boolean => hiddenAt !== null && now - hiddenAt >= thresholdMs;

/**
 * A guest's move is answered by exactly one view from the host. When no view
 * comes back within this delay, the connection (ours or the host's) is treated
 * as dead.
 */
export const MOVE_ECHO_TIMEOUT_MS = 8_000;

export interface EchoWatchdog {
  /** A move went out: start waiting for its echo, unless already waiting. */
  arm(): void;
  /** A view came back: stop waiting when nothing else is owed, else wait afresh. */
  settle(stillOwed: boolean): void;
  /** Nothing is owed any more (reconnect, rejection, teardown). */
  clear(): void;
}

interface EchoWatchdogTimers {
  setTimeout: (callback: () => void, delayMs: number) => number;
  clearTimeout: (id: number) => void;
}

const windowTimers: EchoWatchdogTimers = {
  setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
  clearTimeout: (id) => window.clearTimeout(id),
};

export const createEchoWatchdog = (
  onTimeout: () => void,
  timeoutMs: number = MOVE_ECHO_TIMEOUT_MS,
  timers: EchoWatchdogTimers = windowTimers,
): EchoWatchdog => {
  let timerId: number | null = null;

  const clear = () => {
    if (timerId !== null) {
      timers.clearTimeout(timerId);
      timerId = null;
    }
  };

  const start = () => {
    clear();
    timerId = timers.setTimeout(() => {
      timerId = null;
      onTimeout();
    }, timeoutMs);
  };

  return {
    arm: () => {
      if (timerId === null) {
        start();
      }
    },
    settle: (stillOwed) => {
      if (stillOwed) {
        start();
      } else {
        clear();
      }
    },
    clear,
  };
};

/** How long a connection notice stays on screen. */
export const CONNECTION_NOTICE_DURATION_MS = 6_000;

/** Shown to the player whose move could not be delivered. */
export const CONNECTION_LOST_MESSAGE = 'Connexion perdue : coup annulé. Reconnexion en cours…';
/** Shown to a guest who tries to move while the host is away. */
export const HOST_AWAY_MESSAGE = "L'hôte est déconnecté : attendez son retour.";
/** Shown when the host never answered a move. */
export const CONNECTION_UNSTABLE_MESSAGE = 'Connexion instable : resynchronisation de la partie…';

/**
 * A page back from the background first listens before dropping its socket:
 * whatever reached the socket while the page was frozen (the final view, the
 * end-of-game statistics) is delivered then, and a socket that delivers
 * anything is alive. A guest also asks the host for its view, so a live
 * connection always answers within this delay while the host is online.
 */
export const RESUME_PROBE_MS = 3_000;

/**
 * Whether the socket proved alive since the probe started: it delivered at
 * least one message more than it had then (counted, not timed: a message in the
 * same millisecond as the probe's start would be ambiguous).
 */
export const socketAnsweredProbe = (messagesNow: number, messagesAtProbeStart: number): boolean =>
  messagesNow > messagesAtProbeStart;

/**
 * A reconnected guest asks the host for its view, and asks again at this pace
 * until one comes: a host that is itself reconnecting misses the first request.
 */
export const RESYNC_RETRY_MS = MOVE_ECHO_TIMEOUT_MS;

/**
 * Whether a reconnecting host should take the stored snapshot over the game it
 * holds in memory: only when the snapshot has seen more moves, i.e. another tab
 * of the same seat played on meanwhile. On a tie the memory wins (it may hold
 * moves the server never received).
 */
export const snapshotIsNewer = (memoryMoveCount: number, snapshotMoveCount: number | undefined): boolean =>
  (snapshotMoveCount ?? 0) > memoryMoveCount;

/** The longest a guest waits between two requests for the host's view. */
export const RESYNC_RETRY_MAX_MS = 60_000;

/**
 * How long a guest waits before asking the host for its view again, after
 * `attempt` unanswered requests: doubling from {@link RESYNC_RETRY_MS}, so a
 * host that stays away is not asked every few seconds for minutes.
 */
export const resyncRetryDelay = (attempt: number): number =>
  Math.min(RESYNC_RETRY_MS * 2 ** attempt, RESYNC_RETRY_MAX_MS);

/**
 * Whether a guest's room has its host away mid-game, by the relay's
 * presence. The guest's own socket is fine then: nothing it sends reaches
 * the game until the host is back.
 */
export const isHostAway = (
  room: { status: string; connectedSeats: number[]; hostSeatIndex: number } | null | undefined,
  localIsHost: boolean,
): boolean => !localIsHost && room?.status === 'ACTIVE' && !room.connectedSeats.includes(room.hostSeatIndex);
