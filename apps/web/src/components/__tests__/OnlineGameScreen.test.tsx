import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { GameConfig, GameState } from '@skipbo/game-core';
import type { GameStatsRecord, GameStatsSnapshot } from '@/monitoring/gameStats';

// Capture the snapshot the screen feeds the recorder each render, so we can
// assert the online recording gate (placeholder window vs. real view). The
// record it returns is controllable so tests can simulate the host's tracker
// finalizing a game.
const recorderCalls: (GameStatsSnapshot | null)[] = [];
let recorderLastRecord: GameStatsRecord | null = null;
vi.mock('@/hooks/useGameStatsRecorder', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useGameStatsRecorder')>('@/hooks/useGameStatsRecorder');
  return {
    ...actual,
    useGameStatsRecorder: (snapshot: GameStatsSnapshot | null) => {
      recorderCalls.push(snapshot);
      return { lastRecord: recorderLastRecord };
    },
  };
});

// Stub the online hook so we can drive room status / view availability.
const onlineHook = vi.fn();
vi.mock('@/hooks/useOnlineSkipBoGame', () => ({ useOnlineSkipBoGame: () => onlineHook() }));
vi.mock('@/hooks/useLocalSkipBoGame', () => ({
  useLocalSkipBoGame: () => ({ gameState: makeGameState() }),
}));

vi.mock('@/state/gameStatsHistory', () => ({ appendGameStatsRecord: vi.fn() }));

// Heavy children are irrelevant to the recording gate — render nothing, but
// capture the props each render so the stats-related ones can be asserted.
interface CapturedShellProps {
  onReplay: () => Promise<void> | void;
  replayLabel?: string;
  statsRecord?: GameStatsRecord | null;
  updateNotice?: unknown;
}
const appShellCalls: CapturedShellProps[] = [];
vi.mock('@/components/AppShell', () => ({
  AppShell: (props: CapturedShellProps) => {
    appShellCalls.push(props);
    return null;
  },
}));
const lobbyDialogCalls: Array<{ rematchPlayerCount?: number | null }> = [];
vi.mock('@/state/lobbyPreferences', () => ({ getStoredPlayerName: () => ' Alice ' }));
vi.mock('@/components/DebugStrip', () => ({ DebugStrip: () => null }));
vi.mock('@/components/LobbyDialog', () => ({
  LobbyDialog: (props: { rematchPlayerCount?: number | null }) => {
    lobbyDialogCalls.push(props);
    return null;
  },
  LobbyRemovedDialog: () => null,
}));
vi.mock('@/components/OnlineGameBoard', () => ({ OnlineGameBoard: () => null }));
vi.mock('@/components/LocalGameBoard', () => ({ LocalGameBoard: () => null }));
vi.mock('@/components/OnlineStatusStrip', () => ({ OnlineStatusStrip: () => null }));

import OnlineGameScreen from '@/components/OnlineGameScreen';

function makeGameState(playerCount = 3): GameState {
  return {
    deck: [],
    buildPiles: [[], [], [], []],
    completedBuildPiles: [],
    players: Array.from({ length: playerCount }, (_, index) => ({
      isAI: index !== 0,
      stockPile: [],
      hand: [null, null, null, null, null],
      discardPiles: [[], [], [], []],
    })),
    currentPlayerIndex: 0,
    gameIsOver: false,
    winnerIndex: null,
    selectedCard: null,
    message: { code: 'SELECT_CARD' },
    config: { STOCK_SIZE: 30 } as GameConfig,
  } as GameState;
}

const baseHookReturn = () => ({
  broadcastGameStats: vi.fn(),
  canStartGame: false,
  clearSelection: vi.fn(),
  connectedSeats: [],
  connectionStatus: 'connected',
  debugFillBuildPile: vi.fn(),
  debugFillHandSkipBo: vi.fn(),
  debugClearStockPile: vi.fn(),
  debugClearAiStockPile: vi.fn(),
  debugWin: vi.fn(),
  discardCard: vi.fn(),
  disconnectedSeats: [],
  gameState: makeGameState(),
  hasGameView: false,
  isLocalHost: true,
  kickSeat: vi.fn(),
  leaveLobby: vi.fn(),
  lobbySeats: [],
  myReadyState: 'never-ready',
  playCard: vi.fn(),
  playersBySeatIndex: {},
  receivedGameStats: null,
  rematchOffer: null,
  roomCode: 'ABCD',
  roomStatus: 'ACTIVE',
  seatCapacity: 4,
  selectCard: vi.fn(),
  sendSetReady: vi.fn(),
  sendSetUnready: vi.fn(),
  startGame: vi.fn(),
  lobbyRemovalReason: null,
});

const screenProps = {
  applyUpdateWhenSafe: vi.fn(),
  isApplyingUpdate: false,
  isUpdatePending: false,
  onJoinOnlineGame: vi.fn(),
  onAcceptRematch: vi.fn(),
  onLeaveSession: vi.fn(),
  onReplay: vi.fn(),
  onStartLocalGame: vi.fn(),
  onStartOnlineGame: vi.fn(),
  onUpdateNow: vi.fn(),
  session: { seatIndex: 0, roomCode: 'ABCD', seatCapacity: 4, hostSeatIndex: 0 },
  updateNotice: null,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any;

afterEach(() => {
  recorderCalls.length = 0;
  recorderLastRecord = null;
  appShellCalls.length = 0;
  lobbyDialogCalls.length = 0;
  vi.clearAllMocks();
});

describe('OnlineGameScreen stats gate', () => {
  it('feeds no snapshot while the game is on the placeholder (no view yet)', () => {
    onlineHook.mockReturnValue({ ...baseHookReturn(), roomStatus: 'ACTIVE', hasGameView: false });
    render(<OnlineGameScreen {...screenProps} />);
    expect(recorderCalls.at(-1)).toBeNull();
  });

  it('feeds a real snapshot once the game view has been ingested', () => {
    onlineHook.mockReturnValue({ ...baseHookReturn(), roomStatus: 'ACTIVE', hasGameView: true });
    render(<OnlineGameScreen {...screenProps} />);
    expect(recorderCalls.at(-1)).toMatchObject({ players: expect.any(Array) });
    expect(recorderCalls.at(-1)?.players).toHaveLength(3);
  });

  it('feeds no snapshot for a guest, even once the game view has been ingested', () => {
    // Only the host's tracker is trustworthy (no network delay); a guest must
    // rely solely on the host-broadcast record, never self-track.
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      isLocalHost: false,
      roomStatus: 'ACTIVE',
      hasGameView: true,
    });
    render(<OnlineGameScreen {...screenProps} />);
    expect(recorderCalls.at(-1)).toBeNull();
  });
});

describe('OnlineGameScreen pending-update safe gate', () => {
  it('does not auto-apply while the lobby is open (the room code is being shared)', () => {
    onlineHook.mockReturnValue({ ...baseHookReturn(), roomStatus: 'WAITING' });
    render(<OnlineGameScreen {...screenProps} isUpdatePending />);
    expect(screenProps.applyUpdateWhenSafe).not.toHaveBeenCalled();
  });

  it("auto-applies during an opponent's turn in an active game", () => {
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      roomStatus: 'ACTIVE',
      gameState: { ...makeGameState(), currentPlayerIndex: 1 },
    });
    render(<OnlineGameScreen {...screenProps} isUpdatePending />);
    expect(screenProps.applyUpdateWhenSafe).toHaveBeenCalled();
  });

  it("does not auto-apply during the local player's turn", () => {
    onlineHook.mockReturnValue({ ...baseHookReturn(), roomStatus: 'ACTIVE' });
    render(<OnlineGameScreen {...screenProps} isUpdatePending />);
    expect(screenProps.applyUpdateWhenSafe).not.toHaveBeenCalled();
  });

  it('does not auto-apply on a finished game (victory screen stays up)', () => {
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      roomStatus: 'FINISHED',
      gameState: { ...makeGameState(), currentPlayerIndex: 1, gameIsOver: true, winnerIndex: 1 },
    });
    render(<OnlineGameScreen {...screenProps} isUpdatePending />);
    expect(screenProps.applyUpdateWhenSafe).not.toHaveBeenCalled();
  });
});

describe('OnlineGameScreen stats broadcast/receive', () => {
  const statsRecord: GameStatsRecord = {
    id: 'game-1',
    schemaVersion: 1,
    appVersion: 'vTEST',
    mode: 'online',
    startedAt: '2026-04-05T12:00:00.000Z',
    endedAt: '2026-04-05T12:10:00.000Z',
    durationMs: 600_000,
    totalTurns: 12,
    playerCount: 2,
    stockSize: 10,
    winnerIndex: 0,
    winnerName: 'Alice',
    winnerIsAI: false,
    players: [],
  };

  it('broadcasts the host tracker record once it finalizes and displays it', async () => {
    recorderLastRecord = statsRecord;
    const broadcastGameStats = vi.fn();
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      broadcastGameStats,
      isLocalHost: true,
      roomStatus: 'FINISHED',
      hasGameView: true,
    });

    render(<OnlineGameScreen {...screenProps} />);

    expect(broadcastGameStats).toHaveBeenCalledWith(statsRecord);
    expect(appShellCalls.at(-1)?.statsRecord).toBe(statsRecord);
  });

  it('displays and persists the host-broadcast record for a guest, re-centred on its seat', async () => {
    const { appendGameStatsRecord } = await import('@/state/gameStatsHistory');
    const player = (index: number, seatIndex: number, name: string) => ({
      index,
      seatIndex,
      name,
      isAI: false,
      startStock: 10,
      leftoverStock: index === 0 ? 0 : 4,
      cardsCleared: index === 0 ? 10 : 6,
      turns: 6,
      playTimeMs: 300_000,
      isWinner: index === 0,
    });
    // The host built the record from its own view: host first, viewerIndex 0.
    const hostRecord: GameStatsRecord = {
      ...statsRecord,
      viewerIndex: 0,
      players: [player(0, 0, 'Alice'), player(1, 2, 'Bob')],
    };
    const broadcastGameStats = vi.fn();
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      broadcastGameStats,
      isLocalHost: false,
      receivedGameStats: hostRecord,
      roomStatus: 'FINISHED',
      hasGameView: true,
    });

    render(<OnlineGameScreen {...screenProps} session={{ ...screenProps.session, seatIndex: 2 }} />);

    const expected = { ...hostRecord, viewerIndex: 1 };
    expect(broadcastGameStats).not.toHaveBeenCalled();
    expect(appendGameStatsRecord).toHaveBeenCalledWith(expected);
    expect(appShellCalls.at(-1)?.statsRecord).toEqual(expected);
  });
});

describe('OnlineGameScreen rematch', () => {
  const finishedGame = () => ({
    ...baseHookReturn(),
    roomStatus: 'FINISHED',
    hasGameView: true,
    gameState: { ...makeGameState(3), gameIsOver: true, winnerIndex: 0 },
  });
  const lastShell = () => {
    const props = appShellCalls.at(-1);
    if (!props) throw new Error('AppShell never rendered');
    return props;
  };

  it('keeps the regular replay when no rematch room was offered', async () => {
    onlineHook.mockReturnValue(finishedGame());
    render(<OnlineGameScreen {...screenProps} />);

    expect(lastShell().replayLabel).toBe('Rejouer');
    await act(async () => {
      await lastShell().onReplay();
    });
    expect(screenProps.onReplay).toHaveBeenCalledTimes(1);
    expect(screenProps.onAcceptRematch).not.toHaveBeenCalled();
  });

  it('accepts the announced rematch with the previous player count', async () => {
    const rematchOffer = { roomCode: 'KMP', session: null, announced: true };
    onlineHook.mockReturnValue({ ...finishedGame(), rematchOffer });
    render(<OnlineGameScreen {...screenProps} />);

    expect(lastShell().replayLabel).toBe('Revanche');
    await act(async () => {
      await lastShell().onReplay();
    });
    expect(screenProps.onAcceptRematch).toHaveBeenCalledWith({ ...rematchOffer, expectedPlayerCount: 3 });
    expect(screenProps.onReplay).not.toHaveBeenCalled();
  });

  it('shows the connection notice next to the update banner', () => {
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      roomStatus: 'ACTIVE',
      connectionNotice: 'Connexion perdue : coup annulé. Reconnexion en cours…',
    });
    render(<OnlineGameScreen {...screenProps} updateNotice="banner" />);

    const { container } = render(<>{lastShell().updateNotice as React.ReactNode}</>);
    expect(container.querySelector('[data-testid="connection-notice"]')?.textContent).toContain('Connexion perdue');
    expect(container.textContent).toContain('banner');
  });

  it('announces the connection notice from a status region mounted beforehand', () => {
    onlineHook.mockReturnValue({ ...baseHookReturn(), roomStatus: 'ACTIVE', connectionNotice: null });
    const { rerender } = render(<OnlineGameScreen {...screenProps} />);
    const region = screen.getByTestId('connection-announcement');
    expect(region.getAttribute('role')).toBe('status');
    expect(region.textContent).toBe('');

    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      roomStatus: 'ACTIVE',
      connectionNotice: 'Connexion perdue : coup annulé. Reconnexion en cours…',
    });
    rerender(<OnlineGameScreen {...screenProps} />);

    expect(screen.getByTestId('connection-announcement')).toBe(region);
    expect(region.textContent).toContain('Connexion perdue');
  });

  it('shows why the rematch could not be joined', async () => {
    onlineHook.mockReturnValue({
      ...finishedGame(),
      rematchOffer: { roomCode: 'KMP', session: null, announced: true },
    });
    const onAcceptRematch = vi.fn().mockRejectedValue(new Error('La partie a déjà commencé.'));
    render(<OnlineGameScreen {...screenProps} onAcceptRematch={onAcceptRematch} />);

    expect(lastShell().updateNotice).toBeNull();
    await act(async () => {
      await lastShell().onReplay();
    });
    expect(lastShell().updateNotice).toBeTruthy();
  });

  it('stacks the rematch error above the screen notices', async () => {
    onlineHook.mockReturnValue({
      ...finishedGame(),
      rematchOffer: { roomCode: 'KMP', session: null, announced: true },
    });
    const onAcceptRematch = vi.fn().mockRejectedValue('offline');
    render(<OnlineGameScreen {...screenProps} onAcceptRematch={onAcceptRematch} updateNotice="banner" />);

    expect(lastShell().updateNotice).toBe('banner');
    await act(async () => {
      await lastShell().onReplay();
    });
    expect(lastShell().updateNotice).not.toBe('banner');
    expect(lastShell().updateNotice).toBeTruthy();
  });

  it('readies the player once on entering a rematch lobby', () => {
    const sendSetReady = vi.fn();
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      roomStatus: 'WAITING',
      sendSetReady,
      lobbySeats: [{ seatIndex: 0, readyState: 'never-ready', displayName: null }],
    });
    const { rerender } = render(<OnlineGameScreen {...screenProps} rematch={{ expectedPlayerCount: 2 }} />);
    rerender(<OnlineGameScreen {...screenProps} rematch={{ expectedPlayerCount: 2 }} />);

    expect(sendSetReady).toHaveBeenCalledExactlyOnceWith('Alice');
    expect(lobbyDialogCalls.at(-1)?.rematchPlayerCount).toBe(2);
  });

  it('does not auto-ready outside a rematch', () => {
    const sendSetReady = vi.fn();
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      roomStatus: 'WAITING',
      sendSetReady,
      lobbySeats: [{ seatIndex: 0, readyState: 'never-ready', displayName: null }],
    });
    render(<OnlineGameScreen {...screenProps} />);

    expect(sendSetReady).not.toHaveBeenCalled();
    expect(lobbyDialogCalls.at(-1)?.rematchPlayerCount).toBeNull();
  });

  it('starts the rematch once every previous player is back and ready', () => {
    const startGame = vi.fn();
    const ready = (seatIndex: number) => ({ seatIndex, readyState: 'ready', displayName: `P${seatIndex}` });
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      canStartGame: true,
      connectedSeats: [0, 1],
      lobbySeats: [ready(0), ready(1)],
      roomStatus: 'WAITING',
      startGame,
    });
    const { rerender } = render(<OnlineGameScreen {...screenProps} rematch={{ expectedPlayerCount: 2 }} />);
    rerender(<OnlineGameScreen {...screenProps} rematch={{ expectedPlayerCount: 2 }} />);

    expect(startGame).toHaveBeenCalledTimes(1);
  });

  it('waits for a missing player before starting the rematch', () => {
    const startGame = vi.fn();
    onlineHook.mockReturnValue({
      ...baseHookReturn(),
      canStartGame: true,
      connectedSeats: [0, 1],
      lobbySeats: [
        { seatIndex: 0, readyState: 'ready', displayName: 'A' },
        { seatIndex: 1, readyState: 'ready', displayName: 'B' },
      ],
      roomStatus: 'WAITING',
      startGame,
    });
    render(<OnlineGameScreen {...screenProps} rematch={{ expectedPlayerCount: 3 }} />);

    expect(startGame).not.toHaveBeenCalled();
  });
});

describe('OnlineGameScreen seat release', () => {
  it('hands the shell a way to give the seat back, and takes it away on unmount', () => {
    const leaveLobby = vi.fn();
    onlineHook.mockReturnValue({ ...baseHookReturn(), leaveLobby });
    const releaseSeatRef: { current: (() => void) | null } = { current: null };
    const { unmount } = render(<OnlineGameScreen {...screenProps} releaseSeatRef={releaseSeatRef} />);

    releaseSeatRef.current?.();
    expect(leaveLobby).toHaveBeenCalledTimes(1);

    unmount();
    expect(releaseSeatRef.current).toBeNull();
  });
});
