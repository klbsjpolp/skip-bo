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
/** Shown when the host never answered a move. */
export const CONNECTION_UNSTABLE_MESSAGE = 'Connexion instable : resynchronisation de la partie…';
