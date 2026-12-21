// Heartbeat ping the client sends to the realtime API. AWS API Gateway closes
// idle WebSocket connections after ~10 minutes, but that is not the binding
// limit on a phone: carrier NATs — and a phone sharing its connection — drop an
// idle mapping in well under a minute, killing the socket without a `close`
// event. A ping every 25 s keeps the mapping alive through a long turn.
export const WEBSOCKET_PING_INTERVAL_MS = 25 * 1000;

// Backoff schedule for reconnect attempts on the realtime WebSocket. After the
// last entry we stop retrying automatically and surface a disconnected status.
export const RECONNECT_DELAYS_MS: readonly number[] = [1_000, 2_000, 5_000];

// Grace window the server keeps a disconnected seat reserved before reclaim.
// Must match DISCONNECT_GRACE_MS in apps/realtime-api/src/services/roomService.ts.
export const DISCONNECT_GRACE_MS = 5 * 60 * 1000;

// How often usePwaVersionGate polls runtime-config + the service worker to
// detect that a new web release has been deployed.
export const PWA_UPDATE_CHECK_INTERVAL_MS = 10 * 60 * 1000;

// Minimum gap between event-driven update rechecks (visibility/pageshow/online).
// Mobile app-switching fires these in bursts; this throttle collapses redundant
// `registration.update()` + runtime-config fetches. The periodic poll above is
// unaffected.
export const PWA_UPDATE_RECHECK_MIN_INTERVAL_MS = 30 * 1000;
