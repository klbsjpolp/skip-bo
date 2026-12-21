import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';

import {
  PROTOCOL_VERSION,
  type CreateRoomResponse,
  type RoomSummary,
  type ServerMessage,
} from '@klbsjpolp/realtime-core';
import { parseRematchEvent, SkipboHost, type ClientGameView, type HostRoomMeta } from '@skipbo/skipbo-runtime';

import type { GameAction } from '@skipbo/game-core';
import type { GameStatsRecord } from '@/monitoring/gameStats';
import { RECONNECT_DELAYS_MS, WEBSOCKET_PING_INTERVAL_MS } from '@/config/timing';
import {
  claimSession,
  CLAIM_HEARTBEAT_MS,
  isClaimedElsewhere,
  releaseClaim,
  sessionClaimKey,
} from '@/state/sessionClaim';
import { logRealtime, setRealtimeLogContext } from '@/monitoring/realtimeLog';
import { clearOnlineSession } from '@/state/sessionPersistence';

import {
  RESUME_PROBE_MS,
  isHostAway,
  resyncRetryDelay,
  shouldReconnectOnResume,
  snapshotIsNewer,
  socketAnsweredProbe,
} from './connectionLiveness';
import type { RematchOffer } from './rematch';
import { toRoomMeta, type ConnectionStatus, type HostSnapshotPayload, type LobbyRemovalReason } from './types';

/**
 * Everything the connection layer needs from the owning hook. The shared state,
 * refs, and send/host-orchestration callbacks live in `useOnlineSkipBoGame`; this
 * hook owns only the WebSocket lifecycle (connect / ping / reconnect) and routes
 * incoming server messages back through these collaborators.
 */
export interface UseOnlineConnectionParams {
  session: CreateRoomResponse | null;
  // Shared refs owned by the host hook.
  websocketRef: RefObject<WebSocket | null>;
  authoritativeViewRef: RefObject<ClientGameView | null>;
  viewRef: RefObject<ClientGameView | null>;
  hostRef: RefObject<SkipboHost | null>;
  roomMetaRef: RefObject<HostRoomMeta | null>;
  activeSeatIndicesRef: RefObject<number[]>;
  lastBroadcastTurnRef: RefObject<number | null>;
  intentionalLeaveRef: RefObject<boolean>;
  /** Host only: moves applied to the game in `hostRef` (see HostSnapshotPayload). */
  hostMoveCountRef: RefObject<number>;
  /**
   * Set by this hook while a session is live: drops the current socket, dead or
   * not, and reconnects at once. The owning hook calls it when a send fails or
   * a move's echo never comes.
   */
  reconnectNowRef: RefObject<((reason: string) => void) | null>;
  // Collaborators owned by the host hook.
  setInteractionLocked: (locked: boolean) => void;
  clearTurnPresentationTimeout: () => void;
  ingestView: (incomingView: ClientGameView) => void;
  /** Guest path for host-relayed views: skips echoes made stale by newer local moves. */
  ingestRelayedView: (incomingView: ClientGameView) => void;
  /** Clears the outstanding-echo count when the missing echoes can no longer arrive. */
  resetPendingViewEchoes: () => void;
  pushAuthority: () => void;
  /**
   * Host only, after a reconnect into a game it had won in memory: send again
   * what closes the room (stats record, rematch, `endGame`) if the relay never
   * got it.
   */
  replayGameEnd: () => void;
  sendRaw: (message: unknown) => void;
  sendRelay: (kind: 'move' | 'event' | 'view', payload: unknown, toSeats?: number[]) => void;
  commitView: (nextView: ClientGameView | null) => void;
  updateView: (updater: (currentView: ClientGameView | null) => ClientGameView | null) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setLastError: (error: string | null) => void;
  setRoomSummary: Dispatch<SetStateAction<RoomSummary | null>>;
  setLobbyRemovalReason: (reason: LobbyRemovalReason | null) => void;
  setReceivedGameStats: Dispatch<SetStateAction<GameStatsRecord | null>>;
  /** Guest: the rematch room the host announced before ending the game. */
  setRematchOffer: Dispatch<SetStateAction<RematchOffer | null>>;
}

/**
 * Owns the WebSocket lifecycle for an online session: opening the socket,
 * authenticating, the ping keepalive, exponential-backoff reconnect, and routing
 * each `ServerMessage` to the host hook's collaborators. Re-runs only when the
 * session changes; the collaborators are read through a synced ref so a re-render
 * does not tear down a live socket.
 */
export function useOnlineConnection(params: UseOnlineConnectionParams): void {
  const { session } = params;

  // Keep the latest collaborators reachable from the socket callbacks without
  // making them effect dependencies (they are all stable, and the socket must
  // survive re-renders). Synced in an effect, never during render.
  const paramsRef = useRef(params);
  useEffect(() => {
    paramsRef.current = params;
  });

  // Owned entirely by the connection lifecycle below.
  const pingIntervalRef = useRef<number | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const {
      websocketRef,
      authoritativeViewRef,
      viewRef,
      hostRef,
      roomMetaRef,
      activeSeatIndicesRef,
      lastBroadcastTurnRef,
      intentionalLeaveRef,
      hostMoveCountRef,
      reconnectNowRef,
      setInteractionLocked,
      clearTurnPresentationTimeout,
      ingestView,
      ingestRelayedView,
      resetPendingViewEchoes,
      pushAuthority,
      replayGameEnd,
      sendRaw,
      sendRelay,
      commitView,
      updateView,
      setConnectionStatus,
      setLastError,
      setRoomSummary,
      setLobbyRemovalReason,
      setReceivedGameStats,
      setRematchOffer,
    } = paramsRef.current;

    const clearPingInterval = () => {
      if (pingIntervalRef.current !== null) {
        window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
    };

    const clearReconnectTimeout = () => {
      if (reconnectTimeoutRef.current !== null) {
        window.clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    if (!session) {
      reconnectNowRef.current = null;
      setInteractionLocked(false);
      resetPendingViewEchoes();
      clearReconnectTimeout();
      clearPingInterval();
      clearTurnPresentationTimeout();
      websocketRef.current?.close();
      websocketRef.current = null;
      authoritativeViewRef.current = null;
      viewRef.current = null;
      hostRef.current = null;
      roomMetaRef.current = null;
      activeSeatIndicesRef.current = [];
      lastBroadcastTurnRef.current = null;
      setReceivedGameStats(null);
      setRematchOffer(null);
      return;
    }

    const activeSession = session;
    const localIsHost = activeSession.seatIndex === activeSession.hostSeatIndex;
    authoritativeViewRef.current = null;
    viewRef.current = null;
    intentionalLeaveRef.current = false;
    hostRef.current = null;
    roomMetaRef.current = null;
    activeSeatIndicesRef.current = [];
    lastBroadcastTurnRef.current = null;

    let socket: WebSocket | null = null;
    let isCancelled = false;
    let reconnectAttempt = 0;
    let hiddenAt: number | null = document.visibilityState === 'hidden' ? Date.now() : null;
    // How many messages the current socket delivered, and the pending resume
    // probe and resync retry (see connectionLiveness.ts).
    let messagesReceived = 0;
    let resumeProbeId: number | null = null;
    // Set below, once `connect` exists; read by the reconnect paths that replace it.
    let connectTimeoutId: number | undefined = undefined;
    let resyncRetryId: number | null = null;
    const clearResumeProbe = () => {
      if (resumeProbeId !== null) {
        window.clearTimeout(resumeProbeId);
        resumeProbeId = null;
      }
    };
    const clearResyncRetry = () => {
      if (resyncRetryId !== null) {
        window.clearTimeout(resyncRetryId);
        resyncRetryId = null;
      }
    };
    const roomStatus = () => authoritativeViewRef.current?.room.status ?? roomMetaRef.current?.status ?? null;

    // One tab plays the seat (see state/sessionClaim.ts). This one does now;
    // when another tab claims it, this one steps aside for good instead of
    // reconnecting, which would take the seat back from it.
    claimSession(activeSession.seatToken);
    const yieldToOtherTab = () => {
      if (isCancelled || intentionalLeaveRef.current) {
        return;
      }
      logRealtime('session.claimed-elsewhere', undefined, 'warn');
      intentionalLeaveRef.current = true;
      window.clearTimeout(connectTimeoutId);
      clearReconnectTimeout();
      clearPingInterval();
      clearResumeProbe();
      clearResyncRetry();
      const yieldedSocket = websocketRef.current;
      websocketRef.current = null;
      if (yieldedSocket && yieldedSocket.readyState !== WebSocket.CLOSED) {
        yieldedSocket.close();
      }
      setInteractionLocked(false);
      setConnectionStatus('disconnected');
      setLobbyRemovalReason('other-tab');
    };
    const yieldIfClaimedElsewhere = (): boolean => {
      if (!isClaimedElsewhere(activeSession.seatToken)) {
        return false;
      }
      yieldToOtherTab();
      return true;
    };
    const claimHeartbeatId = window.setInterval(() => {
      if (!yieldIfClaimedElsewhere() && !intentionalLeaveRef.current) {
        claimSession(activeSession.seatToken);
      }
    }, CLAIM_HEARTBEAT_MS);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === sessionClaimKey(activeSession.seatToken)) {
        yieldIfClaimedElsewhere();
      }
    };
    // A page put away (closed, or into the back-forward cache) gives up its
    // claim, so a tab opened next resumes the seat at once.
    const handlePageHide = () => {
      releaseClaim(activeSession.seatToken);
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('pagehide', handlePageHide);
    setRealtimeLogContext({
      room: activeSession,
      seatIndex: activeSession.seatIndex,
      isHost: localIsHost,
    });
    const isCurrentSocket = (candidate: WebSocket): boolean => websocketRef.current === candidate;
    const startPingLoop = (currentSocket: WebSocket) => {
      clearPingInterval();
      pingIntervalRef.current = window.setInterval(() => {
        if (!isCurrentSocket(currentSocket) || currentSocket.readyState !== WebSocket.OPEN) {
          return;
        }

        currentSocket.send(JSON.stringify({ type: 'ping' }));
      }, WEBSOCKET_PING_INTERVAL_MS);
    };
    const scheduleReconnect = () => {
      if (isCancelled || reconnectTimeoutRef.current !== null) {
        return;
      }

      const delay = RECONNECT_DELAYS_MS[Math.min(reconnectAttempt, RECONNECT_DELAYS_MS.length - 1)];
      reconnectAttempt += 1;
      logRealtime('socket.reconnect', { reason: 'closed', attempt: reconnectAttempt, delayMs: delay });
      setConnectionStatus('connecting');
      clearPingInterval();
      reconnectTimeoutRef.current = window.setTimeout(() => {
        reconnectTimeoutRef.current = null;
        connect();
      }, delay);
    };

    // Drop the current socket — it may look OPEN and be dead — and reconnect at
    // once. The dropped socket stops being current first, so its late `close`
    // is ignored instead of scheduling a second reconnect.
    const reconnectNow = (reason: string) => {
      if (isCancelled || intentionalLeaveRef.current) {
        return;
      }

      logRealtime('socket.reconnect', { reason, attempt: 0 }, 'warn');
      clearResumeProbe();
      const staleSocket = websocketRef.current;
      websocketRef.current = null;
      clearReconnectTimeout();
      clearPingInterval();
      setInteractionLocked(false);
      setConnectionStatus('connecting');
      if (staleSocket && staleSocket.readyState !== WebSocket.CLOSED) {
        staleSocket.close();
      }
      // The initial connect may still be queued: this one replaces it.
      window.clearTimeout(connectTimeoutId);
      connect();
    };
    reconnectNowRef.current = reconnectNow;

    // Listen before dropping the socket: what it buffered while the page was
    // frozen or offline (a final view, the statistics) would be lost with it.
    // Used for every "the socket may be dead" hint that is not proof of it.
    const probeThenReconnect = (reason: string) => {
      if (isCancelled || intentionalLeaveRef.current || resumeProbeId !== null) {
        return;
      }
      // A finished room accepts no relay: a new socket could fetch nothing
      // the current one has not already delivered. Only the relay saying so
      // counts — a game over in memory does not prove it accepted `endGame`.
      if (roomStatus() === 'FINISHED') {
        return;
      }
      const probedSocket = websocketRef.current;
      if (!probedSocket || probedSocket.readyState !== WebSocket.OPEN) {
        reconnectNow(reason);
        return;
      }
      const messagesAtProbeStart = messagesReceived;
      if (!localIsHost && roomStatus() === 'ACTIVE') {
        sendRelay('event', { resync: true });
      }
      resumeProbeId = window.setTimeout(() => {
        resumeProbeId = null;
        if (websocketRef.current !== probedSocket || socketAnsweredProbe(messagesReceived, messagesAtProbeStart)) {
          return;
        }
        reconnectNow(reason);
      }, RESUME_PROBE_MS);
    };

    // iOS freezes a hidden page; its socket rarely survives a trip to another
    // app (switching the hotspot on, answering a message). Checking it on the
    // way back costs a few seconds; trusting a dead socket cost whole turns.
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt ??= Date.now();
        return;
      }

      const wasHiddenAt = hiddenAt;
      hiddenAt = null;
      if (shouldReconnectOnResume(wasHiddenAt, Date.now())) {
        probeThenReconnect('resume');
      }
    };
    const handleOnline = () => {
      probeThenReconnect('network-online');
    };
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted && !yieldIfClaimedElsewhere() && !intentionalLeaveRef.current) {
        claimSession(activeSession.seatToken);
        probeThenReconnect('bfcache-restore');
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('pageshow', handlePageShow);

    const connect = () => {
      if (isCancelled || yieldIfClaimedElsewhere()) {
        return;
      }

      // One socket per session: a connect that races another (the initial
      // one still queued when a network event reconnects) drops the older
      // socket rather than leave it open beside the new one. Its late `close`
      // is ignored, since it is no longer current.
      const previousSocket = socket;
      if (
        previousSocket &&
        (previousSocket.readyState === WebSocket.OPEN || previousSocket.readyState === WebSocket.CONNECTING)
      ) {
        previousSocket.close();
      }

      const currentSocket = new WebSocket(activeSession.wsUrl);
      socket = currentSocket;
      websocketRef.current = currentSocket;
      messagesReceived = 0;
      clearResyncRetry();
      // A guest move still waiting for its echo will not get it on this socket:
      // drop it from the board now rather than keep it until a view comes.
      if (!localIsHost && authoritativeViewRef.current && viewRef.current !== authoritativeViewRef.current) {
        commitView(authoritativeViewRef.current);
      }
      // Echoes owed on the previous socket will never arrive on this one; the
      // resync view requested below must not be swallowed as a stale echo.
      resetPendingViewEchoes();
      // Guests request a fresh view from the host once per socket (covers
      // reconnect mid-game; the host has no other way to know we came back).
      // Whether this guest still waits for the host's view on this socket:
      // set by the first ACTIVE presence, cleared only by a view.
      let resyncRequested = false;
      let awaitingHostView = false;
      let hostWasAway = false;
      // Ask again until a view comes: the host may be reconnecting as well.
      // Spaced out, and not at all while the relay says the host is away: its
      // return (a presence) asks at once.
      let resyncAttempt = 0;
      const requestResync = () => {
        clearResyncRetry();
        if (!isCurrentSocket(currentSocket)) {
          return;
        }
        sendRelay('event', { resync: true });
        resyncRetryId = window.setTimeout(requestResync, resyncRetryDelay(resyncAttempt));
        resyncAttempt += 1;
      };

      currentSocket.addEventListener('open', () => {
        if (!isCurrentSocket(currentSocket)) {
          return;
        }

        reconnectAttempt = 0;
        logRealtime('socket.open');
        currentSocket.send(
          JSON.stringify({
            type: 'auth',
            protocolVersion: PROTOCOL_VERSION,
            roomCode: activeSession.roomCode,
            seatIndex: activeSession.seatIndex,
            seatToken: activeSession.seatToken,
          }),
        );
        startPingLoop(currentSocket);
      });

      currentSocket.addEventListener('message', (event) => {
        if (!isCurrentSocket(currentSocket)) {
          return;
        }
        messagesReceived += 1;

        try {
          if (typeof event.data !== 'string') {
            return;
          }

          const message = JSON.parse(event.data) as ServerMessage;

          switch (message.type) {
            case 'gameStarted': {
              setInteractionLocked(false);
              resetPendingViewEchoes();
              setConnectionStatus('connected');
              setLastError(null);
              setReceivedGameStats(null);
              activeSeatIndicesRef.current = message.activeSeatIndices;
              lastBroadcastTurnRef.current = message.currentSeatIndex;

              if (localIsHost) {
                const meta = roomMetaRef.current;
                const stockSize = (message.gameConfig as { stockSize?: number } | undefined)?.stockSize;
                const playerNames = message.activeSeatIndices.map(
                  (seat) => meta?.lobbySeats?.find((s) => s.seatIndex === seat)?.displayName ?? undefined,
                );
                const host = SkipboHost.create({
                  activeSeatIndices: message.activeSeatIndices,
                  allowDebug: import.meta.env.DEV,
                  playerNames,
                  stockSize,
                });
                hostRef.current = host;
                hostMoveCountRef.current = 0;

                if (meta) {
                  ingestView(host.viewForSeat(activeSession.seatIndex, meta));
                  for (const seat of message.activeSeatIndices) {
                    if (seat !== activeSession.seatIndex) {
                      sendRelay('view', host.viewForSeat(seat, meta), [seat]);
                    }
                  }
                  const snapshot: HostSnapshotPayload = {
                    state: host.serializeSnapshot(),
                    activeSeatIndices: message.activeSeatIndices,
                    moveCount: 0,
                  };
                  sendRaw({ type: 'snapshot', payload: snapshot });
                }
              }
              break;
            }
            case 'snapshotRestore': {
              // The host only reconnected: the game in memory is normally at
              // least as recent as the stored snapshot — which misses whatever
              // was played while the socket was silently dead. Keep it, and
              // push it out again (turn included) so the server and the guests
              // catch up. Unless the snapshot has seen more moves: another tab
              // of this seat played on meanwhile, and its game wins.
              const storedPayload = (message.payload as HostSnapshotPayload | null | undefined) ?? null;
              const memoryHost = hostRef.current;
              if (
                localIsHost &&
                memoryHost &&
                !(storedPayload && snapshotIsNewer(hostMoveCountRef.current, storedPayload.moveCount))
              ) {
                logRealtime('host.state-kept', { moveCount: hostMoveCountRef.current });
                lastBroadcastTurnRef.current = null;
                const meta = roomMetaRef.current;
                if (meta) {
                  ingestView(memoryHost.viewForSeat(activeSession.seatIndex, meta));
                }
                pushAuthority();
                if (memoryHost.gameIsOver) {
                  replayGameEnd();
                }
              } else if (localIsHost && storedPayload) {
                const payload = storedPayload;
                activeSeatIndicesRef.current = payload.activeSeatIndices;
                const host = SkipboHost.fromSnapshot(payload.state, payload.activeSeatIndices, import.meta.env.DEV);
                hostRef.current = host;
                hostMoveCountRef.current = payload.moveCount ?? 0;
                lastBroadcastTurnRef.current = host.gameIsOver ? null : host.currentSeatIndex();
                const meta = roomMetaRef.current;
                if (meta) {
                  ingestView(host.viewForSeat(activeSession.seatIndex, meta));
                  for (const seat of payload.activeSeatIndices) {
                    if (seat !== activeSession.seatIndex) {
                      sendRelay('view', host.viewForSeat(seat, meta), [seat]);
                    }
                  }
                }
              }
              break;
            }
            case 'relayed': {
              if (localIsHost) {
                const host = hostRef.current;
                const meta = roomMetaRef.current;
                if (!host || !meta) {
                  break;
                }

                if (message.kind === 'move') {
                  const result = host.applyMove(message.fromSeat, message.payload as GameAction);
                  if (result.ok) {
                    hostMoveCountRef.current += 1;
                    ingestView(host.viewForSeat(activeSession.seatIndex, meta));
                    pushAuthority();
                  } else {
                    // Correct the offending guest with its authoritative view.
                    sendRelay('view', host.viewForSeat(message.fromSeat, meta), [message.fromSeat]);
                  }
                } else if (message.kind === 'event') {
                  const payload = message.payload as { resync?: boolean; move?: GameAction } | null;
                  if (payload?.resync) {
                    sendRelay('view', host.viewForSeat(message.fromSeat, meta), [message.fromSeat]);
                  } else if (payload?.move) {
                    const result = host.applyMove(message.fromSeat, payload.move);
                    if (result.ok) {
                      hostMoveCountRef.current += 1;
                      ingestView(host.viewForSeat(activeSession.seatIndex, meta));
                      pushAuthority();
                    }
                  }
                }
                // Host ignores relayed 'view'.
              } else if (message.kind === 'view') {
                awaitingHostView = false;
                clearResyncRetry();
                ingestRelayedView(message.payload as ClientGameView);
              } else if (message.kind === 'event') {
                const payload = message.payload as { gameStats?: GameStatsRecord } | null;
                // Like the rematch invite, only the host's record is trusted.
                if (payload?.gameStats && message.fromSeat === activeSession.hostSeatIndex) {
                  const record = payload.gameStats;
                  // The host replays the record after a reconnect: same game,
                  // same object, so it is not persisted twice.
                  setReceivedGameStats((previous) => (previous?.id === record.id ? previous : record));
                }
                // Only the host may announce the rematch room.
                const rematchInvite =
                  message.fromSeat === activeSession.hostSeatIndex ? parseRematchEvent(message.payload) : null;
                if (rematchInvite) {
                  setRematchOffer({ roomCode: rematchInvite.roomCode, session: null, announced: true });
                }
              }
              break;
            }
            case 'turn':
              // Views carry the current player; nothing extra to do.
              break;
            case 'presence': {
              // A guest back in a running game is not connected to the game
              // until the host's view comes (ingestView says so); the relay
              // alone answering proves nothing about the host.
              const firstActivePresence = !localIsHost && message.room.status === 'ACTIVE' && !resyncRequested;
              if (firstActivePresence) {
                awaitingHostView = true;
              } else if (message.room.status !== 'ACTIVE') {
                awaitingHostView = false;
              }
              // With the host away, no view can come, and this socket is not
              // the one in trouble: the host's name says it is gone, and a
              // move is refused until it is back.
              const hostAway = isHostAway(message.room, localIsHost);
              if (!awaitingHostView || hostAway) {
                setConnectionStatus('connected');
              } else {
                // The host is back but its view is not: not in the game yet.
                setConnectionStatus('connecting');
              }
              roomMetaRef.current = toRoomMeta(message.room);
              setRoomSummary(message.room);
              if (message.room.status === 'FINISHED') {
                clearOnlineSession(activeSession);
              }
              authoritativeViewRef.current = authoritativeViewRef.current
                ? { ...authoritativeViewRef.current, room: message.room }
                : authoritativeViewRef.current;
              updateView((previousView) => (previousView ? { ...previousView, room: message.room } : previousView));

              // Guest reconnecting into a running game: ask the host for our view.
              if (firstActivePresence) {
                resyncRequested = true;
              }
              if (message.room.status !== 'ACTIVE' || hostAway) {
                clearResyncRetry();
              } else if (awaitingHostView && (firstActivePresence || hostWasAway)) {
                // Asked on the first presence, and again at once when the host
                // comes back (its own view may already be on its way).
                resyncAttempt = 0;
                requestResync();
              }
              hostWasAway = hostAway;
              break;
            }
            case 'actionRejected': {
              setInteractionLocked(false);
              // The rejected move never reached the host, so its echo is not
              // coming; stop waiting for it before restoring the fallback view.
              resetPendingViewEchoes();
              const knownStatus = authoritativeViewRef.current?.room.status ?? roomMetaRef.current?.status ?? null;
              if (knownStatus === null) {
                // The relay refused the stored seat (room gone, seat revoked):
                // say so instead of leaving an empty lobby that never connects.
                intentionalLeaveRef.current = true;
                clearOnlineSession(activeSession);
                setLastError(message.reason);
                setLobbyRemovalReason('seat-lost');
                currentSocket.close();
              } else if (knownStatus === 'WAITING') {
                intentionalLeaveRef.current = true;
                currentSocket.close();
                setLobbyRemovalReason('kicked');
              } else {
                setLastError(message.reason);
                commitView(authoritativeViewRef.current ?? viewRef.current);
              }
              break;
            }
            case 'roomClosed':
              setInteractionLocked(false);
              clearOnlineSession(activeSession);
              if (message.status === 'WAITING' || authoritativeViewRef.current?.room.status === 'WAITING') {
                setLobbyRemovalReason('host-left');
              }
              setRoomSummary((previous) => (previous ? { ...previous, status: message.status } : previous));
              authoritativeViewRef.current = authoritativeViewRef.current
                ? {
                    ...authoritativeViewRef.current,
                    room: { ...authoritativeViewRef.current.room, status: message.status },
                  }
                : authoritativeViewRef.current;
              updateView((previousView) =>
                previousView
                  ? { ...previousView, room: { ...previousView.room, status: message.status } }
                  : previousView,
              );
              break;
          }
        } catch (error) {
          console.warn('Failed to parse websocket message:', error);
        }
      });

      currentSocket.addEventListener('close', (event: CloseEvent) => {
        if (!isCurrentSocket(currentSocket)) {
          return;
        }

        logRealtime('socket.close', { code: event.code, wasClean: event.wasClean });

        websocketRef.current = null;
        setInteractionLocked(false);
        clearPingInterval();
        clearResyncRetry();

        if (isCancelled || intentionalLeaveRef.current) {
          setConnectionStatus('disconnected');
          return;
        }

        scheduleReconnect();
      });

      currentSocket.addEventListener('error', () => {
        if (!isCurrentSocket(currentSocket)) {
          return;
        }

        setConnectionStatus('connecting');
      });
    };

    connectTimeoutId = window.setTimeout(connect, 0);

    return () => {
      isCancelled = true;
      reconnectNowRef.current = null;
      setRealtimeLogContext(null);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('pagehide', handlePageHide);
      window.clearInterval(claimHeartbeatId);
      releaseClaim(activeSession.seatToken);
      window.clearTimeout(connectTimeoutId);
      clearReconnectTimeout();
      clearPingInterval();
      clearResumeProbe();
      clearResyncRetry();
      clearTurnPresentationTimeout();

      if (websocketRef.current === socket) {
        websocketRef.current = null;
      }

      setInteractionLocked(false);

      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close();
      }
    };
    // Collaborators are read from paramsRef (stable); only the session identity
    // should tear down and rebuild the socket.
  }, [session]);
}
