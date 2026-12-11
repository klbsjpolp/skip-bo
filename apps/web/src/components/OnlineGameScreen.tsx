import { useEffect, useMemo } from 'react';

import type { CreateRoomResponse } from '@klbsjpolp/realtime-core';

import { AppShell, type SessionScreenProps } from '@/components/AppShell';
import { DebugStrip } from '@/components/DebugStrip';
import { LobbyDialog, LobbyRemovedDialog } from '@/components/LobbyDialog';
import { LocalGameBoard } from '@/components/LocalGameBoard';
import { OnlineGameBoard } from '@/components/OnlineGameBoard';
import { OnlineStatusStrip } from '@/components/OnlineStatusStrip';
import { BoardKeyboardProvider } from '@/contexts/BoardKeyboardContext';
import { useLocalSkipBoGame } from '@/hooks/useLocalSkipBoGame';
import { useOnlineSkipBoGame } from '@/hooks/useOnlineSkipBoGame';
import { buildGameStatsSnapshot, shouldRecordOnlineStats, useGameStatsRecorder } from '@/hooks/useGameStatsRecorder';
import { withViewerSeat } from '@/monitoring/gameStats';
import { canPlayCard } from '@skipbo/game-core';
import { appendGameStatsRecord } from '@/state/gameStatsHistory';

export interface OnlineGameScreenProps extends SessionScreenProps {
  applyUpdateWhenSafe: () => void;
  onLeaveSession: () => void;
  session: CreateRoomResponse;
}

/**
 * Online (host-authoritative) game screen. This module — together with the
 * online hook, online board, lobby dialogs, and the host runtime it pulls in —
 * is code-split out of the initial bundle and loaded only when a player starts
 * or joins an online game (see the `lazy()` import in App.tsx).
 */
function OnlineGameScreen({
  applyUpdateWhenSafe,
  isApplyingUpdate,
  isUpdatePending,
  onJoinOnlineGame,
  onLeaveSession,
  onReplay,
  onStartLocalGame,
  onStartOnlineGame,
  onUpdateNow,
  session,
  updateNotice,
}: OnlineGameScreenProps) {
  const {
    broadcastGameStats,
    canStartGame,
    clearSelection,
    connectedSeats,
    connectionStatus,
    debugFillBuildPile,
    debugFillHandSkipBo,
    debugClearStockPile,
    debugClearAiStockPile,
    debugDrainDeck,
    debugWin,
    discardCard,
    disconnectedSeats,
    gameState,
    hasGameView,
    isLocalHost,
    kickSeat,
    leaveLobby,
    lobbySeats,
    myReadyState,
    playCard,
    playersBySeatIndex,
    receivedGameStats,
    roomCode,
    roomStatus,
    seatCapacity,
    selectCard,
    sendSetReady,
    sendSetUnready,
    startGame,
    lobbyRemovalReason,
  } = useOnlineSkipBoGame(session);
  const { gameState: localGameState } = useLocalSkipBoGame();

  // Only the host tracks stats: its own view is produced synchronously from
  // its own state with no network delay, so it is the only client that can
  // reconstruct an accurate turn count / duration. Guests would otherwise
  // reconstruct their own approximation from asynchronously-delivered views,
  // producing different numbers per seat for the same finished game (see the
  // broadcast below). Gate on `hasGameView`: while a real server view has not
  // been ingested, `gameState` is the seat-capacity placeholder (4 seats, no
  // display names). Recording it would freeze the wrong player count and
  // generic "IA" names for the whole game (the tracker snapshots names when it
  // opens the recording).
  const isLiveGame = isLocalHost && shouldRecordOnlineStats(roomStatus, hasGameView);
  const statsSnapshot = useMemo(() => (isLiveGame ? buildGameStatsSnapshot(gameState) : null), [isLiveGame, gameState]);
  const { lastRecord: hostStatsRecord } = useGameStatsRecorder(statsSnapshot, {
    mode: 'online',
    isCentralReporter: isLocalHost,
  });

  // Broadcast the host's finalized record to every guest so all seats display
  // the same numbers for the game that just ended.
  useEffect(() => {
    if (isLocalHost && hostStatsRecord) {
      broadcastGameStats(hostStatsRecord);
    }
  }, [isLocalHost, hostStatsRecord, broadcastGameStats]);

  // Guests persist the host's authoritative record (rather than a self-tracked
  // approximation) so the local history stays consistent with what every
  // other seat saw — re-centred on this guest's seat, since the host built it
  // from its own view (host = player 0).
  const guestStatsRecord = useMemo(
    () => (receivedGameStats ? withViewerSeat(receivedGameStats, session.seatIndex) : null),
    [receivedGameStats, session.seatIndex],
  );
  useEffect(() => {
    if (!isLocalHost && guestStatsRecord) {
      appendGameStatsRecord(guestStatsRecord);
    }
  }, [isLocalHost, guestStatsRecord]);

  const statsRecord = isLocalHost ? hostStatsRecord : guestStatsRecord;

  // Online state is rebuilt from the server snapshot after a reload, so applying
  // a pending update is lossless. Only do it at a "safe" moment — never while it
  // is the local player's active turn (index 0 in the recentred view), to avoid
  // cutting off an in-progress action, and never on a finished game so the
  // victory/defeat screen is preserved. The WAITING lobby is deliberately NOT
  // safe either: the lobby dialog is showing the room code the player is trying
  // to share, and a reload would yank it away and bounce them through the resume
  // banner. Updates instead apply before the room is even created (see
  // startOnlineGame/joinGame in App.tsx) or during an opponent's turn.
  const isSafeToApplyUpdate = !gameState.gameIsOver && roomStatus === 'ACTIVE' && gameState.currentPlayerIndex !== 0;

  useEffect(() => {
    if (isUpdatePending && isSafeToApplyUpdate) {
      applyUpdateWhenSafe();
    }
  }, [isUpdatePending, isSafeToApplyUpdate, applyUpdateWhenSafe]);

  const handleLeave = () => {
    leaveLobby();
    onLeaveSession();
  };

  const gameBoard =
    roomStatus === 'WAITING' ? (
      <LocalGameBoard
        gameState={localGameState}
        selectCard={() => undefined}
        playCard={() => Promise.resolve({ success: true, message: '' })}
        discardCard={() => Promise.resolve({ success: true, message: '' })}
        clearSelection={() => undefined}
        canPlayCard={canPlayCard}
      />
    ) : (
      // Gated on a real game view: `useOnlineSkipBoGame` hands back a seat-capacity
      // placeholder state until the first view is ingested, and driving the
      // keyboard against that would resolve moves on cards nobody holds.
      <BoardKeyboardProvider
        enabled={hasGameView}
        gameState={gameState}
        selectCard={selectCard}
        playCard={playCard}
        discardCard={discardCard}
        clearSelection={clearSelection}
      >
        <OnlineGameBoard
          gameState={gameState}
          selectCard={selectCard}
          playCard={playCard}
          discardCard={discardCard}
          clearSelection={clearSelection}
          canPlayCard={canPlayCard}
        />
      </BoardKeyboardProvider>
    );

  return (
    <>
      <LobbyRemovedDialog reason={lobbyRemovalReason} onDismiss={onLeaveSession} />
      <LobbyDialog
        canStartGame={canStartGame}
        connectedSeats={connectedSeats}
        isHost={isLocalHost}
        kickSeat={kickSeat}
        lobbySeats={lobbySeats}
        mySeatIndex={session.seatIndex}
        myReadyState={myReadyState}
        onLeave={handleLeave}
        onReady={sendSetReady}
        onStartGame={startGame}
        onUnready={sendSetUnready}
        open={roomStatus === 'WAITING' && lobbyRemovalReason === null}
        roomCode={roomCode}
        seatCapacity={seatCapacity}
      />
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
        isUpdatePending={isUpdatePending}
        onJoinOnlineGame={onJoinOnlineGame}
        onReplay={onReplay}
        onStartLocalGame={onStartLocalGame}
        onStartOnlineGame={onStartOnlineGame}
        onUpdateNow={onUpdateNow}
        statsRecord={statsRecord}
        statusStrip={
          <OnlineStatusStrip
            canStartGame={canStartGame}
            connectedSeats={connectedSeats}
            connectionStatus={connectionStatus}
            disconnectedSeats={disconnectedSeats}
            isHost={isLocalHost}
            onStartGame={startGame}
            playersBySeatIndex={playersBySeatIndex}
            roomCode={roomCode}
            roomStatus={roomStatus}
            seatCapacity={seatCapacity}
          />
        }
        updateNotice={updateNotice}
      />
    </>
  );
}

export default OnlineGameScreen;
