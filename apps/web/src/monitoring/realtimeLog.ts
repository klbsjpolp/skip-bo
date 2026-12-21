import * as Sentry from '@sentry/react';

/**
 * Structured logs for the online connection: room joins and resumes, socket
 * opens, closes and reconnects, lost moves. Before these, a game abandoned for
 * disconnections left nothing in Sentry but page loads and HTTP spans, and
 * every diagnosis was an inference.
 *
 * Each event goes out as a Sentry log (`realtime.<event>`, searchable in the
 * Logs explorer) and as a breadcrumb, so an error raised later in the session
 * carries the connection history that led to it. Attributes stay technical —
 * seat, close code, durations — never player names. The room code itself is
 * never sent: while a room waits for players it is enough to take a free seat.
 * Events carry `roomRef` instead (see {@link roomRefOf}), and a `roomCode`
 * attribute passed by mistake is dropped.
 */
export type RealtimeLogEvent =
  | 'room.created'
  | 'room.joined'
  | 'session.resumed'
  | 'session.claimed-elsewhere'
  | 'socket.open'
  | 'socket.close'
  | 'socket.reconnect'
  | 'move.send-failed'
  | 'move.echo-timeout'
  | 'host.state-kept'
  | 'host.end-replayed';

export type RealtimeLogAttributes = Record<string, string | number | boolean | null | undefined>;

let sessionContext: RealtimeLogAttributes = {};

/** The room and seat every following event is about; `null` once the session ends. */
export const setRealtimeLogContext = (
  context: { room: { roomCode: string; expiresAt: string }; seatIndex: number; isHost: boolean } | null,
): void => {
  sessionContext = context
    ? { roomRef: roomRefOf(context.room), seatIndex: context.seatIndex, isHost: context.isHost }
    : {};
};

/**
 * A digest that ties together the events of one room across every player's
 * logs without being the code: FNV-1a over the code and the room's expiry, a
 * millisecond timestamp every seat of the room shares and outsiders never see,
 * so a short code cannot be recovered by trying them all.
 */
export const roomRefOf = (room: { roomCode: string; expiresAt: string }): string => {
  let hash = 0x811c9dc5;
  for (const char of `${room.roomCode.trim().toUpperCase()}|${room.expiresAt}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const compactAttributes = (attributes: RealtimeLogAttributes): Record<string, string | number | boolean> =>
  Object.fromEntries(
    Object.entries(attributes).filter(
      (entry): entry is [string, string | number | boolean] => entry[1] != null && entry[0] !== 'roomCode',
    ),
  );

export const logRealtime = (
  event: RealtimeLogEvent,
  attributes: RealtimeLogAttributes = {},
  level: 'info' | 'warn' = 'info',
): void => {
  const message = `realtime.${event}`;
  const data = compactAttributes({ ...sessionContext, ...attributes });

  try {
    if (level === 'warn') {
      Sentry.logger.warn(message, data);
    } else {
      Sentry.logger.info(message, data);
    }
    Sentry.addBreadcrumb({ category: 'realtime', message, data, level: level === 'warn' ? 'warning' : 'info' });
  } catch {
    // Telemetry must never break the connection it describes.
  }
};
