import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { canPlayCard, getStoredStockSize, type GameAction, type MoveResult } from '@skipbo/game-core';

import type { GameStatsRecord } from '@/monitoring/gameStats';
import { type CreateRoomResponse, type RoomSummary } from '@klbsjpolp/realtime-core';
import {
  createRematchEvent,
  isDebugAction,
  type ClientGameView,
  type HostRoomMeta,
  type SkipboHost,
} from '@skipbo/skipbo-runtime';

import { useCardAnimation } from '@/contexts/useCardAnimation';
import { clearOnlineSession } from '@/state/sessionPersistence';
import { createOnlineRoom } from '@/online/api';

import {
  applyOptimisticDiscardView,
  applyOptimisticPlayView,
  attachReshuffle,
  cloneGameStateFromView,
  collectDrawTransitions,
  createPlaceholderGameState,
  getMaxDrawAnimationDuration,
  inferOpponentTransition,
  mergeOpponentRefillTransition,
  resolveSelectableCard,
  scheduleDrawAnimations,
  type OpponentTransition,
  type TurnPresentationOverride,
} from '@/hooks/useOnlineSkipBoGame/helpers';
import { deriveLobbyState } from '@/hooks/useOnlineSkipBoGame/lobbyState';
import { createViewEchoTracker } from '@/hooks/useOnlineSkipBoGame/viewEchoes';
import {
  CONNECTION_LOST_MESSAGE,
  HOST_AWAY_MESSAGE,
  isHostAway,
  CONNECTION_NOTICE_DURATION_MS,
  CONNECTION_UNSTABLE_MESSAGE,
  createEchoWatchdog,
  type EchoWatchdog,
} from '@/hooks/useOnlineSkipBoGame/connectionLiveness';
import { logRealtime } from '@/monitoring/realtimeLog';
import {
  createEndGameSignal,
  END_GAME_STATS_GRACE_MS,
  type EndGameSignal,
} from '@/hooks/useOnlineSkipBoGame/endGameSignal';
import {
  createRematchProvisioner,
  selectUsableRematchOffer,
  type RematchOffer,
  type RematchProvisioner,
} from '@/hooks/useOnlineSkipBoGame/rematch';
import { useDebugActions } from '@/game/debugActions';
import { preparePlayCardIntent, prepareDiscardCardIntent } from '@/game/moveIntents';
import { startDiscardCardAnimation, startPlayCardAnimation } from '@/game/moveAnimations';
import {
  type ConnectionStatus,
  type HostSnapshotPayload,
  type LobbyRemovalReason,
} from '@/hooks/useOnlineSkipBoGame/types';
import { useOnlineConnection } from '@/hooks/useOnlineSkipBoGame/useOnlineConnection';

export { inferOpponentTransition, type OpponentTransition };
export { END_GAME_STATS_GRACE_MS };

export function useOnlineSkipBoGame(session: CreateRoomResponse | null) {
  const [view, setView] = useState<ClientGameView | null>(null);
  // Latest room/lobby summary. During WAITING there is no game view yet, so the
  // lobby UI is driven from `presence` alone.
  const [roomSummary, setRoomSummary] = useState<RoomSummary | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [lastError, setLastError] = useState<string | null>(null);
  // Why the board just jumped back or froze: a move that could not be
  // delivered, or a host that never answered. Cleared after a few seconds.
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null);
  const [turnPresentationOverride, setTurnPresentationOverride] = useState<TurnPresentationOverride | null>(null);
  const [lobbyRemovalReason, setLobbyRemovalReason] = useState<LobbyRemovalReason | null>(null);
  // The host-computed, authoritative end-of-game stats record, relayed to every
  // guest so all seats display identical numbers (see `broadcastGameStats`).
  const [receivedGameStats, setReceivedGameStats] = useState<GameStatsRecord | null>(null);
  // The rematch room this seat may move into once the game is over: the one
  // the host provisioned (host) or the one it announced (guests). See rematch.ts.
  const [rematchOffer, setRematchOffer] = useState<RematchOffer | null>(null);
  const authoritativeViewRef = useRef<ClientGameView | null>(null);
  const interactionLockRef = useRef(false);
  const intentionalLeaveRef = useRef(false);
  const viewRef = useRef<ClientGameView | null>(null);
  const websocketRef = useRef<WebSocket | null>(null);
  const turnPresentationTimeoutRef = useRef<number | null>(null);
  // Host-authoritative state. Only populated when the local seat is the host.
  const hostRef = useRef<SkipboHost | null>(null);
  const activeSeatIndicesRef = useRef<number[]>([]);
  const roomMetaRef = useRef<HostRoomMeta | null>(null);
  const lastBroadcastTurnRef = useRef<number | null>(null);
  // Host only: moves applied to the game in hostRef, stored with each snapshot.
  const hostMoveCountRef = useRef(0);
  // Host only: the last stats record and rematch offer, sent again when a
  // reconnect finds the room still open after a win (see replayGameEnd).
  const lastGameStatsRef = useRef<GameStatsRecord | null>(null);
  const rematchOfferRef = useRef<RematchOffer | null>(null);
  // Host only: the `endGame` message held back until the end-of-game stats have
  // been relayed (a finished room rejects relays). See endGameSignal.ts.
  const endGameSignalRef = useRef<EndGameSignal | null>(null);
  // Host only: provisions and announces the rematch room once per game.
  const rematchProvisionerRef = useRef<RematchProvisioner | null>(null);
  // Duration (ms) of the local play/discard animation that the user just
  // started. When that action ends the turn, the next player's draw animation
  // is held back by this much so the acting player sees the same sequence
  // (own move first, then the next player drawing) that remote players see.
  const pendingLocalActionAnimationRef = useRef(0);
  // Guest only: tracks the authoritative view echoes the host still owes us for
  // moves already applied optimistically. See viewEchoes.ts for the rules.
  const viewEchoesRef = useRef(createViewEchoTracker());
  // Set by useOnlineConnection while a session is live. See connectionLiveness.ts.
  const reconnectNowRef = useRef<((reason: string) => void) | null>(null);
  const echoWatchdogRef = useRef<EchoWatchdog | null>(null);
  const { driver } = useCardAnimation();

  const isHost = session != null && session.seatIndex === session.hostSeatIndex;

  // Guest only: a move whose echo never comes means a dead connection, ours or
  // the host's. Reconnecting asks the host for a fresh view, which replaces the
  // optimistic one — so a move that never arrived visibly comes back.
  const getEchoWatchdog = useCallback((): EchoWatchdog => {
    echoWatchdogRef.current ??= createEchoWatchdog(() => {
      logRealtime('move.echo-timeout', { pendingEchoes: viewEchoesRef.current.pending() }, 'warn');
      setConnectionNotice(CONNECTION_UNSTABLE_MESSAGE);
      reconnectNowRef.current?.('echo-timeout');
    });
    return echoWatchdogRef.current;
  }, []);

  // Reconnect at once after a failed send, unless a connection is already
  // being opened (a burst of failed sends must not churn sockets).
  const reconnectAfterFailedSend = useCallback((reason: string): void => {
    if (websocketRef.current?.readyState === WebSocket.CONNECTING) {
      return;
    }
    reconnectNowRef.current?.(reason);
  }, []);

  // A guest move needs a live socket before anything is shown: the optimistic
  // play would otherwise stay on screen with nothing sent.
  const refuseMoveWhileOffline = useCallback((): boolean => {
    if (isHost) {
      return false;
    }
    if (websocketRef.current?.readyState === WebSocket.OPEN) {
      if (!isHostAway(roomMetaRef.current, false)) {
        return false;
      }
      // Our socket is fine; the host would never get the move.
      setConnectionNotice(HOST_AWAY_MESSAGE);
      return true;
    }
    logRealtime('move.send-failed', { when: 'before-send' }, 'warn');
    setConnectionNotice(CONNECTION_LOST_MESSAGE);
    reconnectAfterFailedSend('send-failed');
    return true;
  }, [isHost, reconnectAfterFailedSend]);

  // A guest leaving before its echo must not log a timeout for a dead session.
  useEffect(() => () => echoWatchdogRef.current?.clear(), []);

  useEffect(() => {
    rematchOfferRef.current = rematchOffer;
  }, [rematchOffer]);

  useEffect(() => {
    if (connectionNotice === null) {
      return;
    }
    const timeoutId = window.setTimeout(() => setConnectionNotice(null), CONNECTION_NOTICE_DURATION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [connectionNotice]);

  const setInteractionLocked = useCallback((locked: boolean) => {
    interactionLockRef.current = locked;
  }, []);
  const isInteractionBlocked = useCallback(() => interactionLockRef.current, []);
  const commitView = useCallback((nextView: ClientGameView | null) => {
    viewRef.current = nextView;
    setView(nextView);
  }, []);
  const updateView = useCallback((updater: (currentView: ClientGameView | null) => ClientGameView | null) => {
    const nextView = updater(viewRef.current);
    viewRef.current = nextView;
    setView(nextView);
  }, []);
  const clearTurnPresentationTimeout = useCallback(() => {
    if (turnPresentationTimeoutRef.current !== null) {
      window.clearTimeout(turnPresentationTimeoutRef.current);
      turnPresentationTimeoutRef.current = null;
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Wire helpers
  // ---------------------------------------------------------------------------
  const sendRaw = useCallback((message: unknown): boolean => {
    if (!websocketRef.current || websocketRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    websocketRef.current.send(JSON.stringify(message));
    return true;
  }, []);

  const sendRelay = useCallback(
    (kind: 'move' | 'event' | 'view', payload: unknown, toSeats?: number[]): boolean =>
      sendRaw({ type: 'relay', kind, payload, toSeats }),
    [sendRaw],
  );

  // Created lazily so it can close over `sendRaw`; one signal per hook instance.
  // `endGame` goes out (at most once per game) when both the stats record and
  // the rematch invitation are on the wire, or when the grace delay runs out.
  const getEndGameSignal = useCallback((): EndGameSignal => {
    endGameSignalRef.current ??= createEndGameSignal({
      send: (winnerSeatIndex) => sendRaw({ type: 'endGame', winnerSeatIndex }),
      requirements: ['stats', 'rematch'],
    });
    return endGameSignalRef.current;
  }, [sendRaw]);

  // Host only: provision the rematch room and announce it while the relay is
  // still open (a finished room rejects relays). Created lazily, once per hook
  // instance — i.e. once per game, since each room gets its own screen.
  const getRematchProvisioner = useCallback((): RematchProvisioner => {
    rematchProvisionerRef.current ??= createRematchProvisioner({
      createRoom: () => createOnlineRoom(hostRef.current?.getState().config.STOCK_SIZE ?? getStoredStockSize()),
      canAnnounce: () => !getEndGameSignal().isSent(),
      announce: (roomCode) => sendRelay('event', createRematchEvent(roomCode)),
      onOffer: setRematchOffer,
      onSettled: () => getEndGameSignal().satisfy('rematch'),
    });
    return rematchProvisionerRef.current;
  }, [getEndGameSignal, sendRelay]);

  useEffect(() => () => endGameSignalRef.current?.dispose(), []);

  // The host computes end-of-game stats from its own state — no network delay,
  // no risk of missing an intermediate view — so it is the only trustworthy
  // source. Broadcast the finalized record to every other seat (defaults to
  // all other seats) so guests display and persist the same numbers instead of
  // reconstructing an approximation from asynchronously-delivered views.
  //
  // This must reach the guests *before* the room turns FINISHED: the relay
  // server rejects every relay in a finished room (409), so the deferred
  // `endGame` is only released once the record is on the wire.
  const broadcastGameStats = useCallback(
    (record: GameStatsRecord): void => {
      lastGameStatsRef.current = record;
      // Only a record that left counts: one lost to a dead socket is sent
      // again on reconnect (replayGameEnd) before `endGame` may go out.
      if (sendRelay('event', { gameStats: record })) {
        getEndGameSignal().satisfy('stats');
      }
    },
    [getEndGameSignal, sendRelay],
  );

  // ---------------------------------------------------------------------------
  // Rendering: ingest a redacted ClientGameView (host generates it; guests
  // receive it). This is the single rendering path for both roles — opponent
  // animation inference and optimistic reconciliation are unchanged.
  // ---------------------------------------------------------------------------
  const ingestView = useCallback(
    (incomingView: ClientGameView): void => {
      setInteractionLocked(false);
      setConnectionStatus('connected');
      setLastError(null);
      authoritativeViewRef.current = incomingView;

      // Consume the pending local-action duration: the next player's draw is
      // delayed by it only when the local player's move ended the turn.
      const localActionAnimationDuration = pendingLocalActionAnimationRef.current;
      pendingLocalActionAnimationRef.current = 0;

      if ((incomingView.room.status === 'FINISHED' || incomingView.gameIsOver) && session) {
        clearOnlineSession(session);
      }

      const previousView = viewRef.current;
      if (!previousView) {
        commitView(incomingView);
        return;
      }

      const previousState = cloneGameStateFromView(previousView);
      const nextState = cloneGameStateFromView(incomingView);
      const drawTransitions = collectDrawTransitions(previousState, nextState);
      const opponentTransition = inferOpponentTransition(previousState, nextState);
      if (opponentTransition) {
        mergeOpponentRefillTransition(drawTransitions, previousState, nextState);
      }
      attachReshuffle(drawTransitions, previousState, nextState, opponentTransition?.completedCards);
      const hasReshuffle = drawTransitions.some((transition) => transition.reshuffle);
      const turnChanged = previousView.currentPlayerIndex !== incomingView.currentPlayerIndex;
      const holdPreviousTurnPresentation = () => {
        if (!turnChanged) {
          return;
        }

        clearTurnPresentationTimeout();
        setTurnPresentationOverride({
          currentPlayerIndex: previousView.currentPlayerIndex,
          message: previousView.message,
        });
      };
      const applyTurnPresentationDelay = (duration: number) => {
        if (!turnChanged || duration <= 0) {
          clearTurnPresentationTimeout();
          setTurnPresentationOverride(null);
          return;
        }

        clearTurnPresentationTimeout();
        turnPresentationTimeoutRef.current = window.setTimeout(() => {
          turnPresentationTimeoutRef.current = null;
          setTurnPresentationOverride(null);
        }, duration);
      };

      if (opponentTransition) {
        holdPreviousTurnPresentation();
        commitView(incomingView);
        const opponentAnimationDuration = driver.animateMove(previousState, opponentTransition.action, {
          cardOverride: opponentTransition.animationCard,
          sourceRevealedOverride: opponentTransition.sourceRevealed,
          targetSettledInStateOverride: true,
          targetPileLengthOverride: opponentTransition.targetPileLength,
          targetRevealedOverride: true,
        });
        const completionAnimationDuration =
          opponentTransition.completedCards && opponentTransition.completedBuildPileIndex !== undefined
            ? driver.animateCompletion(
                previousState,
                opponentTransition.completedBuildPileIndex,
                opponentTransition.completedCards,
                previousState.completedBuildPiles.length,
                100,
                opponentAnimationDuration,
              )
            : 0;

        // A Remélange pours the Retrait back, so it has to wait for the
        // completed pile to have landed there.
        const drawBaseDelay = hasReshuffle
          ? Math.max(opponentAnimationDuration, completionAnimationDuration)
          : opponentAnimationDuration;
        scheduleDrawAnimations(driver, drawTransitions, drawBaseDelay);
        applyTurnPresentationDelay(
          Math.max(opponentAnimationDuration, getMaxDrawAnimationDuration(driver, drawTransitions, drawBaseDelay)),
        );
      } else {
        // After the local player's own turn-ending discard, the authoritative
        // view advances the turn AND refills the next player's hand in one go.
        // Hold that draw until the local discard animation has finished so the
        // acting player sees the same sequence (own discard, then the next
        // player drawing) that remote players see.
        const drawBaseDelay = localActionAnimationDuration;
        const drawAnimationDuration = getMaxDrawAnimationDuration(driver, drawTransitions, drawBaseDelay);
        if (drawAnimationDuration > 0) {
          holdPreviousTurnPresentation();
        }
        scheduleDrawAnimations(driver, drawTransitions, drawBaseDelay);
        applyTurnPresentationDelay(drawAnimationDuration);
        commitView(incomingView);
      }
    },
    [clearTurnPresentationTimeout, commitView, driver, session, setInteractionLocked],
  );

  // Guest entry point for views relayed by the host. Drops stale echoes (see
  // viewEchoes.ts); everything else flows into ingestView unchanged.
  const ingestRelayedView = useCallback(
    (incomingView: ClientGameView): void => {
      const shouldRender = viewEchoesRef.current.shouldRender();
      echoWatchdogRef.current?.settle(viewEchoesRef.current.pending() > 0);
      if (!shouldRender) {
        // Stale echo: a newer view reflecting our latest move is on its way.
        // Record it as the authoritative fallback (actionRejected recovery)
        // without rendering it.
        authoritativeViewRef.current = incomingView;
        return;
      }

      ingestView(incomingView);
    },
    [ingestView],
  );

  const resetPendingViewEchoes = useCallback((): void => {
    viewEchoesRef.current.reset();
    echoWatchdogRef.current?.clear();
  }, []);

  // ---------------------------------------------------------------------------
  // Host authority: push each guest its redacted view, the abstract turn, the
  // reconnection snapshot, and the game-over signal.
  // ---------------------------------------------------------------------------
  const pushAuthority = useCallback((): void => {
    const host = hostRef.current;
    const meta = roomMetaRef.current;
    if (!host || !meta || !session) {
      return;
    }

    // Advance the server's abstract turn BEFORE relaying the views. Otherwise a
    // guest could receive a "your turn" view and fire a move that reaches the
    // server before its currentSeatIndex is updated — a spurious rejection.
    const currentTurn = host.gameIsOver ? null : host.currentSeatIndex();
    if (currentTurn !== null && currentTurn !== lastBroadcastTurnRef.current) {
      lastBroadcastTurnRef.current = currentTurn;
      sendRaw({ type: 'setTurn', currentSeatIndex: currentTurn });
    }

    for (const seat of activeSeatIndicesRef.current) {
      if (seat === session.seatIndex) {
        continue;
      }

      sendRelay('view', host.viewForSeat(seat, meta), [seat]);
    }

    const snapshot: HostSnapshotPayload = {
      state: host.serializeSnapshot(),
      activeSeatIndices: activeSeatIndicesRef.current,
      moveCount: hostMoveCountRef.current,
    };
    if (!sendRaw({ type: 'snapshot', payload: snapshot })) {
      // Nothing reached the server. The game stays in memory and is pushed
      // again in full once the socket is back (see `snapshotRestore`).
      reconnectAfterFailedSend('host-push-failed');
    }

    if (host.gameIsOver) {
      // Hold `endGame` back until the stats record has been relayed: the server
      // marks the room FINISHED on `endGame` and then rejects every relay, so
      // sending it here would strand the guests without the final statistics.
      // The record is produced one render later (the recorder observes the view
      // we just ingested), hence the deferral rather than an ordering swap.
      // `arm` is idempotent, so pushing authority again while finished is safe.
      getEndGameSignal().arm(host.winnerSeatIndex());
      // The rematch invitation is the other thing `endGame` waits for.
      void getRematchProvisioner().start();
    }
  }, [getEndGameSignal, getRematchProvisioner, reconnectAfterFailedSend, sendRaw, sendRelay, session]);

  // Host only, reconnected into a still-open room with a game won in memory:
  // the stats record, the rematch room or `endGame` may have gone into a dead
  // socket. Send again whatever the room needs to close.
  const replayGameEnd = useCallback((): void => {
    const host = hostRef.current;
    if (!host?.gameIsOver) {
      return;
    }
    const signal = getEndGameSignal();
    // The rematch room first: satisfying the stats below can release
    // `endGame`, after which the relay accepts nothing more.
    const offer = rematchOfferRef.current;
    if (offer && sendRelay('event', createRematchEvent(offer.roomCode)) && !offer.announced) {
      // The guests now take it as announced; the host must too, or it would
      // enter the rematch room without the auto-ready the guests expect.
      setRematchOffer({ ...offer, announced: true });
    }
    // Read before the stats replay: satisfying them can flush a held-back
    // `endGame` right here, and that one must not be followed by a resend.
    const wasSent = signal.isSent();
    const record = lastGameStatsRef.current;
    if (record && sendRelay('event', { gameStats: record })) {
      signal.satisfy('stats');
    }
    if (!wasSent) {
      // Never sent before the drop: it went out just now, or goes out as
      // usual once its requirements are met.
      return;
    }
    logRealtime('host.end-replayed', { withStats: record !== null, withRematch: offer !== null });
    sendRaw({ type: 'endGame', winnerSeatIndex: host.winnerSeatIndex() });
  }, [getEndGameSignal, sendRaw, sendRelay]);

  const applyHostAction = useCallback(
    (action: GameAction): boolean => {
      const host = hostRef.current;
      const meta = roomMetaRef.current;
      if (!host || !meta || !session) {
        return false;
      }

      const result = host.applyMove(session.seatIndex, action);
      if (!result.ok) {
        setLastError(result.error ?? null);
        return false;
      }
      hostMoveCountRef.current += 1;

      ingestView(host.viewForSeat(session.seatIndex, meta));
      pushAuthority();
      return true;
    },
    [ingestView, pushAuthority, session],
  );

  const sendAction = useCallback(
    /** Whether the move was applied (host) or went out on the socket (guest). */
    (action: GameAction): boolean => {
      if (isHost) {
        return applyHostAction(action);
      }

      if (isDebugAction(action)) {
        return sendRelay('event', { move: action });
      } else if (sendRelay('move', action)) {
        // The host will echo exactly one view for this move; count it so
        // ingestRelayedView can skip echoes that predate later local moves.
        viewEchoesRef.current.expectEcho();
        getEchoWatchdog().arm();
        return true;
      } else {
        // The socket closed between the check and the send: undo the
        // optimistic step rather than leave a move on screen that never left.
        logRealtime('move.send-failed', { when: 'send', action: action.type }, 'warn');
        commitView(authoritativeViewRef.current ?? viewRef.current);
        setConnectionNotice(CONNECTION_LOST_MESSAGE);
        reconnectAfterFailedSend('send-failed');
        return false;
      }
    },
    [applyHostAction, commitView, getEchoWatchdog, isHost, reconnectAfterFailedSend, sendRelay],
  );

  // Owns the WebSocket lifecycle (connect / ping / reconnect) and routes server
  // messages back through the collaborators below. All shared state and host
  // orchestration stay here; only the socket plumbing lives in the connection hook.
  useOnlineConnection({
    session,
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
  });

  const gameState = useMemo(() => {
    const baseState = view
      ? cloneGameStateFromView(view)
      : createPlaceholderGameState(session?.roomCode ?? '', session?.seatCapacity ?? 4);

    if (!turnPresentationOverride) {
      return baseState;
    }

    return {
      ...baseState,
      currentPlayerIndex: turnPresentationOverride.currentPlayerIndex,
      message: turnPresentationOverride.message,
    };
  }, [session?.roomCode, session?.seatCapacity, turnPresentationOverride, view]);

  const {
    debugFillBuildPile,
    debugFillHandSkipBo,
    debugClearStockPile,
    debugClearAiStockPile,
    debugDrainDeck,
    debugWin,
  } = useDebugActions(sendAction);

  const startGame = useCallback(() => {
    sendRaw({ type: 'startGame', clientVersion: roomMetaRef.current?.version ?? viewRef.current?.room.version });
  }, [sendRaw]);

  const selectCard = useCallback(
    (source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => {
      const currentState = gameState;
      const player = currentState.players[currentState.currentPlayerIndex];

      if (
        currentState.currentPlayerIndex !== 0 ||
        !player ||
        connectionStatus !== 'connected' ||
        isInteractionBlocked()
      ) {
        return;
      }

      const card = resolveSelectableCard(player, source, index, discardPileIndex);
      if (!card || refuseMoveWhileOffline()) {
        return;
      }

      updateView((previousView) =>
        previousView
          ? {
              ...previousView,
              message: { code: 'SELECT_DESTINATION' as const },
              selectedCard: { card, source, index, discardPileIndex },
            }
          : previousView,
      );

      sendAction({ type: 'SELECT_CARD', source, index, discardPileIndex });
    },
    [connectionStatus, gameState, isInteractionBlocked, refuseMoveWhileOffline, sendAction, updateView],
  );

  const clearSelection = useCallback(() => {
    if (isInteractionBlocked()) {
      return;
    }

    updateView((previousView) =>
      previousView ? { ...previousView, message: { code: 'YOUR_TURN' as const }, selectedCard: null } : previousView,
    );

    sendAction({ type: 'CLEAR_SELECTION' });
  }, [isInteractionBlocked, sendAction, updateView]);

  const playCard = useCallback(
    async (buildPile: number): Promise<MoveResult> => {
      const currentView = viewRef.current;
      if (!currentView) {
        return { success: false, message: 'Aucune carte sélectionnée' };
      }
      const currentState = cloneGameStateFromView(currentView);

      if (isInteractionBlocked()) {
        return { success: false, message: 'Action en cours' };
      }

      const intent = preparePlayCardIntent(currentState, buildPile);
      if (!intent.valid) {
        return { success: false, message: intent.error };
      }

      if (refuseMoveWhileOffline()) {
        return { success: false, message: CONNECTION_LOST_MESSAGE };
      }

      setInteractionLocked(true);

      const { playAnimationDuration, completionAnimationDuration } = startPlayCardAnimation(
        currentState,
        buildPile,
        intent.completedBuildPileCards,
        driver,
      );

      // The refill this play triggers comes back in the next view. When it
      // reshuffles, hold it until the play (and any completion) has landed: the
      // Retrait it pours into the Pioche includes that completed pile.
      if (intent.refillPlan.reshuffle) {
        pendingLocalActionAnimationRef.current = intent.completedBuildPileCards
          ? completionAnimationDuration
          : playAnimationDuration;
      }

      if (viewRef.current) {
        commitView(applyOptimisticPlayView(viewRef.current, buildPile, intent.willEmptyHand));
      }

      const sent = sendAction({ type: 'PLAY_CARD', buildPile });
      setInteractionLocked(false);
      if (!sent) {
        // Nothing will come back for this move: no later view may wait on it.
        pendingLocalActionAnimationRef.current = 0;
        return { success: false, message: CONNECTION_LOST_MESSAGE };
      }
      return { success: true, message: 'Carte jouée' };
    },
    [commitView, driver, isInteractionBlocked, refuseMoveWhileOffline, sendAction, setInteractionLocked],
  );

  const discardCard = useCallback(
    (discardPile: number): Promise<MoveResult> =>
      new Promise((resolve) => {
        const currentView = viewRef.current;
        if (!currentView) {
          resolve({ success: false, message: 'Aucune carte sélectionnée' });
          return;
        }
        const currentState = cloneGameStateFromView(currentView);

        if (isInteractionBlocked()) {
          resolve({ success: false, message: 'Action en cours' });
          return;
        }

        const intent = prepareDiscardCardIntent(currentState);
        if (!intent.valid) {
          resolve({ success: false, message: intent.error });
          return;
        }

        if (refuseMoveWhileOffline()) {
          resolve({ success: false, message: CONNECTION_LOST_MESSAGE });
          return;
        }

        setInteractionLocked(true);

        const discardAnimationDuration = startDiscardCardAnimation(currentState, discardPile, driver);

        if (viewRef.current) {
          commitView(applyOptimisticDiscardView(viewRef.current, discardPile));
        }

        // A discard ends the turn; hold the next player's draw until this
        // discard animation finishes (consumed by the next ingestView).
        pendingLocalActionAnimationRef.current = discardAnimationDuration;
        const sent = sendAction({ type: 'DISCARD_CARD', discardPile });
        setInteractionLocked(false);
        if (!sent) {
          pendingLocalActionAnimationRef.current = 0;
          resolve({ success: false, message: CONNECTION_LOST_MESSAGE });
          return;
        }
        resolve({ success: true, message: 'Carte défaussée' });
      }),
    [commitView, driver, isInteractionBlocked, refuseMoveWhileOffline, sendAction, setInteractionLocked],
  );

  const sendSetReady = useCallback(
    (playerName?: string): void => {
      sendRaw({ type: 'setReady', playerName });
    },
    [sendRaw],
  );

  const sendSetUnready = useCallback((): void => {
    sendRaw({ type: 'setUnready' });
  }, [sendRaw]);

  const kickSeat = useCallback(
    (targetSeatIndex: number): void => {
      sendRaw({ type: 'kickSeat', targetSeatIndex });
    },
    [sendRaw],
  );

  const leaveLobby = useCallback((): void => {
    intentionalLeaveRef.current = true;
    sendRaw({ type: 'leaveLobby' });
  }, [sendRaw]);

  const {
    canStartGame,
    connectedSeats,
    disconnectedSeats,
    hostSeatIndex,
    isLocalHost,
    lobbySeats,
    myReadyState,
    playersBySeatIndex,
    roomCode,
    roomStatus,
    seatCapacity,
  } = deriveLobbyState(view, roomSummary, session);

  return {
    broadcastGameStats,
    canStartGame,
    clearSelection,
    connectedSeats,
    connectionNotice,
    connectionStatus,
    debugFillBuildPile,
    debugFillHandSkipBo,
    debugClearStockPile,
    debugClearAiStockPile,
    debugDrainDeck,
    debugWin,
    disconnectedSeats,
    gameState,
    receivedGameStats,
    // Usable only once the room is FINISHED (see selectUsableRematchOffer).
    rematchOffer: selectUsableRematchOffer(rematchOffer, roomStatus),
    // True once a real server view has been ingested. Until then `gameState`
    // is the seat-capacity placeholder, which must not be recorded as a game.
    hasGameView: view !== null,
    hostSeatIndex,
    isLocalHost,
    kickSeat,
    lastError,
    leaveLobby,
    lobbySeats,
    myReadyState,
    playCard,
    playersBySeatIndex,
    roomCode,
    roomStatus,
    seatCapacity,
    selectCard,
    sendSetReady,
    sendSetUnready,
    startGame,
    discardCard,
    canPlayCard,
    lobbyRemovalReason,
  };
}
