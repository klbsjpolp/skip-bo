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
 * room code, seat, close code, durations — never player names.
 */
export type RealtimeLogEvent =
  | 'room.created'
  | 'room.joined'
  | 'session.resumed'
  | 'socket.open'
  | 'socket.close'
  | 'socket.reconnect'
  | 'move.send-failed'
  | 'move.echo-timeout'
  | 'host.state-kept';

export type RealtimeLogAttributes = Record<string, string | number | boolean | null | undefined>;

let sessionContext: RealtimeLogAttributes = {};

/** The room and seat every following event is about; `null` once the session ends. */
export const setRealtimeLogContext = (
  context: { roomCode: string; seatIndex: number; isHost: boolean } | null,
): void => {
  sessionContext = context ?? {};
};

const compactAttributes = (attributes: RealtimeLogAttributes): Record<string, string | number | boolean> =>
  Object.fromEntries(
    Object.entries(attributes).filter((entry): entry is [string, string | number | boolean] => entry[1] != null),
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
