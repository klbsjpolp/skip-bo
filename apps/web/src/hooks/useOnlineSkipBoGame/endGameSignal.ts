/**
 * Host-side bookkeeping for the deferred `endGame` message.
 *
 * The host may not send `endGame` the moment the game is over. The server marks
 * the room FINISHED on `endGame` and then rejects every relay (409), while the
 * authoritative end-of-game stats record — the one all seats display — is only
 * produced a render later, when the stats recorder observes the final view. So
 * `endGame` is *armed* when the game ends and only *flushed* once the record is
 * on the wire.
 *
 * The same holds for anything else the guests must receive before the relay
 * closes — notably the rematch invitation (see rematch.ts). Those prerequisites
 * are declared as `requirements` and reported with `satisfy`; `endGame` goes
 * out once all of them are met.
 *
 * Two rules make the room always reach FINISHED without ever double-signalling:
 *
 * - A fallback timer flushes anyway if the record never materializes (e.g. the
 *   recorder never opened one after a host reconnect).
 * - `endGame` goes out at most once per game: arming is refused after a flush,
 *   and a flush with nothing armed is a no-op. A record arriving *after* the
 *   timer already fired must not send a second `endGame`.
 */

/**
 * How long the host waits for its end-of-game requirements before sending
 * `endGame` anyway: its own stats record (normally the very next render) and
 * the rematch room, an HTTP `POST /rooms` that a Lambda cold start can hold up
 * for several seconds. `endGame` goes out as soon as both are met, so the
 * bound only costs time when room creation is slow; it is the safety net that
 * guarantees the room reaches FINISHED.
 */
export const END_GAME_STATS_GRACE_MS = 8000;

export interface EndGameSignal {
  /**
   * Defer `endGame` for `winnerSeatIndex` and start the fallback timer.
   * No-op once armed or once already sent, so it is safe to call on every
   * authority push while the game sits finished.
   */
  arm(winnerSeatIndex: number | null): void;
  /**
   * Send the armed `endGame` now and cancel the fallback timer. No-op when
   * nothing is armed — including after a previous flush.
   */
  flush(): void;
  /**
   * Record that one of the {@link EndGameSignalOptions.requirements} is on the
   * wire. Once every requirement is met, an armed `endGame` is flushed.
   */
  satisfy(requirement: string): void;
  /** Clear the fallback timer without sending (unmount). */
  dispose(): void;
  /** Whether an `endGame` is armed and not yet sent. Exposed for assertions. */
  isArmed(): boolean;
  /** Whether `endGame` has already gone out. Exposed for assertions. */
  isSent(): boolean;
}

export interface EndGameSignalOptions {
  /**
   * Sends the `endGame` message. Called at most once per signal. Declared as a
   * property rather than a method so destructuring it does not trip
   * `@typescript-eslint/unbound-method`.
   */
  send: (winnerSeatIndex: number | null) => void;
  /** Fallback delay; defaults to {@link END_GAME_STATS_GRACE_MS}. */
  graceMs?: number;
  /**
   * What must be relayed before `endGame` may go out (e.g. the stats record and
   * the rematch invitation). With none, only an explicit `flush` sends it.
   */
  requirements?: readonly string[];
}

export const createEndGameSignal = ({
  send,
  graceMs = END_GAME_STATS_GRACE_MS,
  requirements = [],
}: EndGameSignalOptions): EndGameSignal => {
  let pending: { winnerSeatIndex: number | null } | null = null;
  let timeoutId: number | null = null;
  let sent = false;
  const outstanding = new Set(requirements);
  const isReady = () => requirements.length > 0 && outstanding.size === 0;

  const clearTimer = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const flush = () => {
    if (!pending) return;
    const { winnerSeatIndex } = pending;
    pending = null;
    clearTimer();
    sent = true;
    send(winnerSeatIndex);
  };

  return {
    arm: (winnerSeatIndex) => {
      if (sent || pending) return;
      pending = { winnerSeatIndex };
      if (isReady()) {
        flush();
        return;
      }
      timeoutId = window.setTimeout(() => {
        timeoutId = null;
        flush();
      }, graceMs);
    },
    flush,
    satisfy: (requirement) => {
      outstanding.delete(requirement);
      if (isReady()) flush();
    },
    dispose: clearTimer,
    isArmed: () => pending !== null,
    isSent: () => sent,
  };
};
