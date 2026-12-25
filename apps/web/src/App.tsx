import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';

import type { CreateRoomResponse } from '@klbsjpolp/realtime-core';

import { useLocalSkipBoGame } from '@/hooks/useLocalSkipBoGame';
import type { GameType } from '@/app/types';
import { AppShell, type SessionScreenProps } from '@/components/AppShell';
import { AppUpdatedBanner } from '@/components/AppUpdatedBanner';
import { ForcedUpdateOverlay } from '@/components/ForcedUpdateOverlay';
import { ResumeGameBanner } from '@/components/ResumeGameBanner';
import { JoinInviteDialog } from '@/components/JoinInviteDialog';
import { LocalGameBoard } from '@/components/LocalGameBoard';
import { BoardKeyboardProvider } from '@/contexts/BoardKeyboardContext';
import { isSafeToApplyLocalUpdate } from '@/lib/localUpdateGate';
import { awaitRecoveryReload } from '@/lib/chunkLoadRecovery';
import { isClaimedElsewhere } from '@/state/sessionClaim';
import { logRealtime, roomRefOf } from '@/monitoring/realtimeLog';
import { applyPendingUpdateBeforeOnlineStart } from '@/lib/onlineUpdateGate';
import { canPlayCard } from '@skipbo/game-core';
import { createOnlineRoom, joinOnlineRoom } from '@/online/api';
import {
  clearJoinParamFromLocation,
  parseJoinInvite,
  planInviteBoot,
  resumableSessionFor,
  shouldReleaseSeat,
  type JoinInvite,
} from '@/online/inviteLink';
import type { RematchAcceptance, RematchContext } from '@/hooks/useOnlineSkipBoGame/rematch';
import { getStoredStockSize } from '@skipbo/game-core';
import { clearOnlineSession, loadOnlineSession, saveOnlineSession } from '@/state/sessionPersistence';
import {
  getRequestedStatsDialogMode,
  getRequestedUiFixtureName,
  getStatsDialogFixtureRecord,
  getUiFixture,
  type UiFixtureName,
} from '@/testing/uiFixtures';
import { DebugStrip } from '@/components/DebugStrip';
import { HintButton } from '@/components/HintButton';
import { useMoveHint } from '@/hooks/useMoveHint';
import { usePwaVersionGate } from '@/hooks/usePwaVersionGate';
import type { ApplyServiceWorkerUpdateOptions } from '@/lib/pwaUpdates';
import { useThemeColorMeta } from '@/hooks/useThemeColorMeta';
import { useThemeUsageReporter } from '@/hooks/useThemeUsageReporter';
import { buildGameStatsSnapshot, useGameStatsRecorder } from '@/hooks/useGameStatsRecorder';

// Code-split: the online stack (host runtime, online hook, online board, lobby
// dialogs) is fetched only when a player actually starts or joins an online
// game, keeping it out of the initial load for the common local-AI path.
const OnlineGameScreen = lazy(() => import('@/components/OnlineGameScreen').then(awaitRecoveryReload));

const fixtureActionResult = Promise.resolve({ success: true, message: 'Fixture mode' });

// A hard update is blocking — the build sits below the protocol floor — so a
// no-op apply strands the player there rather than merely delaying a feature.
// Every use below is an explicit user action (New Game / Play Online / Join /
// the update button / the overlay), which is exactly the bar
// `forceReloadIfNotStaged` sets, and in local mode `ForcedUpdateOverlay` isn't
// rendered, so those handlers are the only recovery path a stuck client has.
const FORCE_UPDATE: ApplyServiceWorkerUpdateOptions = { forceReloadIfNotStaged: true };

function FixtureApp({ fixtureName }: { fixtureName: UiFixtureName }) {
  const gameState = getUiFixture(fixtureName);
  const gameBoard = (
    <LocalGameBoard
      gameState={gameState}
      selectCard={() => undefined}
      playCard={() => fixtureActionResult}
      discardCard={() => fixtureActionResult}
      clearSelection={() => undefined}
      canPlayCard={canPlayCard}
    />
  );

  return (
    <AppShell
      fixtureName={fixtureName}
      gameBoard={gameBoard}
      isGameOver={gameState.gameIsOver}
      playerCount={gameState.players.length}
      onJoinOnlineGame={() => Promise.resolve()}
      onReplay={() => undefined}
      onStartLocalGame={() => undefined}
      onStartOnlineGame={() => Promise.resolve()}
      statsRecord={getStatsDialogFixtureRecord(getRequestedStatsDialogMode())}
    />
  );
}

interface LocalGameScreenProps extends SessionScreenProps {
  applyUpdateWhenSafe: () => void;
}

function LocalGameScreen({
  applyUpdateWhenSafe,
  isApplyingUpdate,
  isUpdatePending,
  onJoinOnlineGame,
  onReplay,
  onStartLocalGame,
  onStartOnlineGame,
  onUpdateNow,
  updateNotice,
}: LocalGameScreenProps) {
  const {
    clearSelection,
    debugFillBuildPile,
    debugFillHandSkipBo,
    debugClearStockPile,
    debugClearAiStockPile,
    debugDrainDeck,
    debugWin,
    discardCard,
    gameState,
    getLatestGameState,
    handCover,
    playCard,
    seatOrderedGameState,
    selectCard,
  } = useLocalSkipBoGame();
  const moveHint = useMoveHint({
    gameState,
    selectCard,
    getLatestGameState,
    isHandHidden: handCover !== undefined,
  });

  const statsSnapshot = useMemo(() => buildGameStatsSnapshot(seatOrderedGameState), [seatOrderedGameState]);
  const { lastRecord: statsRecord } = useGameStatsRecorder(statsSnapshot, {
    mode: 'local',
    isCentralReporter: true,
  });

  // Apply a pending update without a wall-clock deadline: a service worker that
  // finishes downloading minutes after open is still caught on the next idle
  // render, while an in-progress game is never reloaded out from under the
  // player. See isSafeToApplyLocalUpdate for what counts as a lossless moment.
  const isSafeToApplyUpdate = isSafeToApplyLocalUpdate(gameState);

  useEffect(() => {
    if (isUpdatePending && isSafeToApplyUpdate) {
      applyUpdateWhenSafe();
    }
  }, [isUpdatePending, isSafeToApplyUpdate, applyUpdateWhenSafe]);

  const gameBoard = (
    <BoardKeyboardProvider
      gameState={gameState}
      selectCard={selectCard}
      playCard={playCard}
      discardCard={discardCard}
      clearSelection={clearSelection}
      requestHint={moveHint.requestHint}
    >
      <LocalGameBoard
        gameState={gameState}
        selectCard={selectCard}
        playCard={playCard}
        discardCard={discardCard}
        clearSelection={clearSelection}
        canPlayCard={canPlayCard}
        handCover={handCover}
      />
    </BoardKeyboardProvider>
  );

  return (
    <AppShell
      debugStrip={
        <DebugStrip
          debugFillBuildPile={() => debugFillBuildPile(0)}
          debugFillHandSkipBo={debugFillHandSkipBo}
          debugClearStockPile={debugClearStockPile}
          debugClearAiStockPile={debugClearAiStockPile}
          debugDrainDeck={debugDrainDeck}
          debugWin={debugWin}
        />
      }
      gameBoard={gameBoard}
      isApplyingUpdate={isApplyingUpdate}
      isGameOver={gameState.gameIsOver}
      playerCount={gameState.players.length}
      isUpdatePending={isUpdatePending}
      onJoinOnlineGame={onJoinOnlineGame}
      onReplay={onReplay}
      onStartLocalGame={onStartLocalGame}
      onStartOnlineGame={onStartOnlineGame}
      onUpdateNow={onUpdateNow}
      statsRecord={statsRecord}
      statusStrip={gameState.gameIsOver ? undefined : <HintButton {...moveHint} />}
      updateNotice={updateNotice}
    />
  );
}

function LiveApp() {
  // An invite link (`?join=<code>`) to the room this device already sits in
  // resumes that session; any other one is confirmed in JoinInviteDialog.
  const [bootPlan] = useState(() => {
    const storedSession = loadOnlineSession();
    return planInviteBoot(
      parseJoinInvite(window.location.search),
      storedSession,
      storedSession !== null && isClaimedElsewhere(storedSession.seatToken),
    );
  });
  const [currentGameType, setCurrentGameType] = useState<GameType>(
    bootPlan.resumeSession ? 'online-human' : 'local-ai',
  );
  const [localSessionVersion, setLocalSessionVersion] = useState(0);
  const [onlineSession, setOnlineSession] = useState<CreateRoomResponse | null>(bootPlan.resumeSession);
  const [pendingResumeSession, setPendingResumeSession] = useState<CreateRoomResponse | null>(
    bootPlan.pendingResumeSession,
  );
  const [joinInvite, setJoinInvite] = useState<JoinInvite | null>(bootPlan.invite);
  // Set by the mounted online screen: gives its seat back to the relay.
  const releaseSeatRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (bootPlan.resumeSession) {
      const resumed = bootPlan.resumeSession;
      logRealtime('session.resumed', { roomRef: roomRefOf(resumed), seatIndex: resumed.seatIndex, via: 'boot' });
    }
  }, [bootPlan]);
  // Set when the current online room was entered through « Revanche ».
  const [rematchContext, setRematchContext] = useState<RematchContext | null>(null);
  // A local single-player game can't be rebuilt after a reload, so we hold off the
  // blocking minimum-version auto-reload while in local mode and apply it on the
  // next deliberate action instead (see the game-start handlers below).
  const isLocalMode = currentGameType === 'local-ai';
  const {
    applyUpdateOnceForCurrentTarget,
    currentAppVersion,
    dismissJustUpdated,
    isApplyingUpdate,
    isHardUpdateRequired,
    isUpdatePending,
    justUpdatedFromVersion,
    latestAppVersion,
    minimumSupportedVersion,
    reloadToUpdate,
  } = usePwaVersionGate({ deferHardUpdate: isLocalMode });

  const startLocalGame = () => {
    // A new game leaves the online room for good: the stored session is resumed
    // at boot without asking, so keeping it would bring the next reload back
    // into the room the player just walked away from. Cleared before the update
    // branches below, whose reload would otherwise do exactly that.
    if (onlineSession) {
      // Tell the relay too: a seat only forgotten here stays reserved, and in
      // the lobby or mid-game the others would wait on it.
      releaseSeatAndLeave();
    }
    // A seat only offered on the banner stays offered: no screen holds its
    // socket to give it back, and forgetting it would leave it reserved with
    // no way back in. The banner's own dismiss forgets it.

    // A required hard update was deferred while in local mode — apply it now and
    // abort the start (the reload boots into a fresh local game).
    if (isHardUpdateRequired) {
      void reloadToUpdate(FORCE_UPDATE);
      return;
    }

    // Starting a fresh local game is a lossless moment to apply a pending soft
    // update — but the `runtime:` channel can report a version before the service
    // worker has staged it, in which case `reloadToUpdate()` is a no-op. Fire it
    // and still start the game so a lagging SW can't leave "New Game" stuck.
    if (isUpdatePending) {
      void reloadToUpdate();
    }

    setCurrentGameType('local-ai');
    setLocalSessionVersion((currentValue) => currentValue + 1);
  };

  const enterOnlineSession = (
    session: CreateRoomResponse,
    { rematch = null, viaRematch = false }: { rematch?: RematchContext | null; viaRematch?: boolean } = {},
  ) => {
    // Moving to another room leaves this one for good; « Revanche » leaves a
    // finished room, which holds nothing for the others to wait on.
    if (shouldReleaseSeat(onlineSession, session, viaRematch) && !isClaimedElsewhere(onlineSession!.seatToken)) {
      releaseSeatRef.current?.();
    }
    saveOnlineSession(session);
    setPendingResumeSession(null);
    setRematchContext(rematch);
    setOnlineSession(session);
    setCurrentGameType('online-human');
  };

  const startOnlineGame = async (stockSize = getStoredStockSize()) => {
    // Never contact the server on a build below the protocol floor — apply the
    // deferred hard update first (the reload aborts this start).
    if (isHardUpdateRequired) {
      void reloadToUpdate(FORCE_UPDATE);
      return;
    }

    // Apply a pending soft update now, before a room code exists to share —
    // the lobby is no longer a safe auto-apply moment. A committed reload
    // aborts this start; otherwise fall through and create the room.
    if (await applyPendingUpdateBeforeOnlineStart(isUpdatePending, reloadToUpdate)) {
      return;
    }

    const session = await createOnlineRoom(stockSize);
    logRealtime('room.created', { roomRef: roomRefOf(session), seatIndex: session.seatIndex });
    enterOnlineSession(session);
  };

  const joinGame = async (roomCode: string) => {
    if (isHardUpdateRequired) {
      void reloadToUpdate(FORCE_UPDATE);
      return;
    }

    // Same as startOnlineGame: land a pending soft update on this deliberate
    // action rather than reloading the lobby out from under the player.
    if (await applyPendingUpdateBeforeOnlineStart(isUpdatePending, reloadToUpdate)) {
      return;
    }

    // Already seated in that room (typed its code again, or tapped its invite
    // link): re-enter the stored seat instead of reserving a second one.
    const storedSession = resumableSessionFor(roomCode, loadOnlineSession());
    if (storedSession) {
      logRealtime('session.resumed', {
        roomRef: roomRefOf(storedSession),
        seatIndex: storedSession.seatIndex,
        via: 'join',
      });
      enterOnlineSession(storedSession);
      return;
    }

    const session = await joinOnlineRoom(roomCode);
    logRealtime('room.joined', { roomRef: roomRefOf(session), seatIndex: session.seatIndex });
    enterOnlineSession(session);
  };

  // « Revanche »: the host moves into the room it provisioned, guests join it
  // by code. No soft-update gate here — there is no code left to share, and the
  // next safe moment (an opponent's turn) applies a pending update losslessly.
  const acceptRematch = async ({ announced, expectedPlayerCount, roomCode, session }: RematchAcceptance) => {
    if (isHardUpdateRequired) {
      void reloadToUpdate(FORCE_UPDATE);
      return;
    }

    const rematchSession = session ?? (await joinOnlineRoom(roomCode));
    enterOnlineSession(rematchSession, {
      rematch: announced ? { expectedPlayerCount } : null,
      viaRematch: true,
    });
  };

  const joinFromInvite = async (roomCode: string) => {
    await joinGame(roomCode);
    setJoinInvite(null);
  };

  const dismissJoinInvite = () => {
    clearJoinParamFromLocation();
    setJoinInvite(null);
  };

  // Once in a room, drop `?join=` so a reload does not offer to join it again.
  // Kept until then: an update reload during the join must still find it.
  useEffect(() => {
    if (onlineSession) {
      clearJoinParamFromLocation();
    }
  }, [onlineSession]);

  const leaveOnlineSession = () => {
    // Only the seat this tab is leaving: another tab may have stored its own,
    // or be playing this very seat now, which must keep it.
    const leftSession = onlineSession ?? pendingResumeSession;
    if (!leftSession || !isClaimedElsewhere(leftSession.seatToken)) {
      clearOnlineSession(leftSession ?? undefined);
    }
    setPendingResumeSession(null);
    setRematchContext(null);
    setOnlineSession(null);
    setCurrentGameType('local-ai');
  };

  // Leaving for good: the relay is told too, unless another tab plays the seat.
  const releaseSeatAndLeave = () => {
    const leftSession = onlineSession ?? pendingResumeSession;
    if (!leftSession || !isClaimedElsewhere(leftSession.seatToken)) {
      releaseSeatRef.current?.();
    }
    leaveOnlineSession();
  };

  const resumeOnlineSession = () => {
    if (!pendingResumeSession) return;
    setRematchContext(null);
    setOnlineSession(pendingResumeSession);
    setCurrentGameType('online-human');
    setPendingResumeSession(null);
  };

  const dismissPendingResumeSession = () => {
    // Another tab playing this seat still needs it stored.
    if (pendingResumeSession && !isClaimedElsewhere(pendingResumeSession.seatToken)) {
      clearOnlineSession(pendingResumeSession);
    }
    setPendingResumeSession(null);
  };

  const replayCurrentGame = async () => {
    if (currentGameType === 'local-ai') {
      startLocalGame();
      return;
    }

    await startOnlineGame();
  };

  const showResumeBanner = pendingResumeSession !== null && onlineSession === null;
  const showUpdatedBanner = justUpdatedFromVersion !== null;
  const updateNotice = (
    <>
      {showResumeBanner ? (
        <ResumeGameBanner
          isResuming={false}
          onDismiss={dismissPendingResumeSession}
          onResume={resumeOnlineSession}
          roomCode={pendingResumeSession.roomCode}
        />
      ) : null}
      {showUpdatedBanner ? (
        <AppUpdatedBanner currentVersion={currentAppVersion} onDismiss={dismissJustUpdated} />
      ) : null}
    </>
  );
  const hasUpdateNotice = showResumeBanner || showUpdatedBanner;

  // Fire-and-forget form for void-returning UI callbacks; the start handlers
  // above await the promise instead to know whether to abort. Explicit user
  // presses (the update button, the forced-update overlay) escalate a no-op
  // apply to a network force-refresh — without it, a client whose service
  // worker never stages the advertised build (seen on iOS standalone PWAs)
  // presses the button, the label flashes, and nothing else ever happens.
  const updateNow = () => {
    void reloadToUpdate(FORCE_UPDATE);
  };

  const screen =
    currentGameType === 'online-human' && onlineSession ? (
      <Suspense fallback={null}>
        <OnlineGameScreen
          key={`${onlineSession.roomCode}-${onlineSession.seatToken}`}
          applyUpdateWhenSafe={applyUpdateOnceForCurrentTarget}
          isApplyingUpdate={isApplyingUpdate}
          isUpdatePending={isUpdatePending}
          onAcceptRematch={acceptRematch}
          onJoinOnlineGame={joinGame}
          onLeaveSession={leaveOnlineSession}
          onReplay={replayCurrentGame}
          onStartLocalGame={startLocalGame}
          onStartOnlineGame={startOnlineGame}
          onUpdateNow={updateNow}
          rematch={rematchContext}
          releaseSeatRef={releaseSeatRef}
          session={onlineSession}
          updateNotice={hasUpdateNotice ? updateNotice : undefined}
        />
      </Suspense>
    ) : (
      <LocalGameScreen
        key={`local-${localSessionVersion}`}
        applyUpdateWhenSafe={applyUpdateOnceForCurrentTarget}
        isApplyingUpdate={isApplyingUpdate}
        isUpdatePending={isUpdatePending}
        onJoinOnlineGame={joinGame}
        onReplay={replayCurrentGame}
        onStartLocalGame={startLocalGame}
        onStartOnlineGame={startOnlineGame}
        onUpdateNow={updateNow}
        updateNotice={hasUpdateNotice ? updateNotice : undefined}
      />
    );

  return (
    <>
      {screen}
      <JoinInviteDialog invite={joinInvite} onDismiss={dismissJoinInvite} onJoin={joinFromInvite} />
      {isHardUpdateRequired && !isLocalMode && minimumSupportedVersion ? (
        <ForcedUpdateOverlay
          currentVersion={currentAppVersion}
          isReloading={isApplyingUpdate}
          latestVersion={latestAppVersion}
          minimumSupportedVersion={minimumSupportedVersion}
          onReload={updateNow}
        />
      ) : null}
    </>
  );
}

function App() {
  useThemeColorMeta();
  useThemeUsageReporter();
  const fixtureName = getRequestedUiFixtureName();

  if (fixtureName) {
    return <FixtureApp fixtureName={fixtureName} />;
  }

  return <LiveApp />;
}

export default App;
