import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GameConfig, GameState } from '@skipbo/game-core';
import type { ApplyServiceWorkerUpdateOptions } from '@/lib/pwaUpdates';

// Controllable stand-in for the version gate so tests can flip pending/hard
// update states and observe what the start handlers do with reloadToUpdate.
const versionGate = {
  applyUpdateOnceForCurrentTarget: vi.fn(),
  currentAppVersion: 'v1.0.0',
  dismissJustUpdated: vi.fn(),
  dismissSoftUpdate: vi.fn(),
  hasPendingServiceWorkerUpdate: false,
  isApplyingUpdate: false,
  isHardUpdateRequired: false,
  isUpdatePending: false,
  justUpdatedFromVersion: null as string | null,
  lastCheckAt: null,
  latestAppVersion: null,
  minimumSupportedVersion: null as string | null,
  reloadToUpdate: vi.fn<(options?: ApplyServiceWorkerUpdateOptions) => Promise<boolean>>(),
  shouldShowSoftUpdate: false,
};
// A blocking hard update (and any explicit update press) must escalate a no-op
// apply to a network force-refresh; the automatic soft path must not.
const FORCE_UPDATE: ApplyServiceWorkerUpdateOptions = { forceReloadIfNotStaged: true };
vi.mock('@/hooks/usePwaVersionGate', () => ({
  usePwaVersionGate: () => ({ ...versionGate }),
}));

const createOnlineRoomMock = vi.fn();
const joinOnlineRoomMock = vi.fn();
vi.mock('@/online/api', () => ({
  createOnlineRoom: (...args: unknown[]) => createOnlineRoomMock(...args),
  joinOnlineRoom: (...args: unknown[]) => joinOnlineRoomMock(...args),
}));

let storedSession: unknown = null;
const saveOnlineSessionMock = vi.fn();
const clearOnlineSessionMock = vi.fn();
vi.mock('@/state/sessionPersistence', () => ({
  clearOnlineSession: (...args: unknown[]) => clearOnlineSessionMock(...args),
  loadOnlineSession: () => storedSession,
  saveOnlineSession: (...args: unknown[]) => saveOnlineSessionMock(...args),
}));

function makeGameState(): GameState {
  return {
    deck: [],
    buildPiles: [[], [], [], []],
    completedBuildPiles: [],
    players: Array.from({ length: 2 }, (_, index) => ({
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

vi.mock('@/hooks/useLocalSkipBoGame', () => ({
  useLocalSkipBoGame: () => ({
    clearSelection: vi.fn(),
    debugFillBuildPile: vi.fn(),
    debugFillHandSkipBo: vi.fn(),
    debugClearStockPile: vi.fn(),
    debugClearAiStockPile: vi.fn(),
    debugWin: vi.fn(),
    discardCard: vi.fn(),
    gameState: makeGameState(),
    playCard: vi.fn(),
    selectCard: vi.fn(),
  }),
}));

vi.mock('@/hooks/useGameStatsRecorder', () => ({
  buildGameStatsSnapshot: () => null,
  useGameStatsRecorder: () => ({ lastRecord: null }),
}));

vi.mock('@/contexts/useCardAnimation', () => ({
  useCardAnimation: () => ({ waitForAnimations: vi.fn(), activeAnimations: [] }),
}));

vi.mock('@/hooks/useThemeColorMeta', () => ({ useThemeColorMeta: () => undefined }));
vi.mock('@/hooks/useThemeUsageReporter', () => ({ useThemeUsageReporter: () => undefined }));

// Presentational children are irrelevant here — render nothing, but capture the
// AppShell props each render so the session handlers can be driven directly.
interface CapturedShellProps {
  onStartOnlineGame: (stockSize?: number) => Promise<void>;
  onJoinOnlineGame: (roomCode: string) => Promise<void>;
  onStartLocalGame: () => void;
  onUpdateNow?: () => void;
}
const appShellCalls: CapturedShellProps[] = [];
vi.mock('@/components/AppShell', () => ({
  AppShell: (props: CapturedShellProps) => {
    appShellCalls.push(props);
    return null;
  },
}));
const onlineScreenCalls: unknown[] = [];
vi.mock('@/components/OnlineGameScreen', () => ({
  default: (props: unknown) => {
    onlineScreenCalls.push(props);
    return null;
  },
}));
vi.mock('@/components/LocalGameBoard', () => ({ LocalGameBoard: () => null }));
vi.mock('@/components/DebugStrip', () => ({ DebugStrip: () => null }));
vi.mock('@/components/AppUpdatedBanner', () => ({ AppUpdatedBanner: () => null }));
vi.mock('@/components/ResumeGameBanner', () => ({ ResumeGameBanner: () => null }));
vi.mock('@/components/ForcedUpdateOverlay', () => ({ ForcedUpdateOverlay: () => null }));
interface CapturedInviteProps {
  invite: unknown;
  onDismiss: () => void;
  onJoin: (roomCode: string) => Promise<void>;
}
const inviteDialogCalls: CapturedInviteProps[] = [];
vi.mock('@/components/JoinInviteDialog', () => ({
  JoinInviteDialog: (props: CapturedInviteProps) => {
    inviteDialogCalls.push(props);
    return null;
  },
}));

import App from '@/App';

const lastShellProps = () => {
  const props = appShellCalls.at(-1);
  if (!props) throw new Error('AppShell never rendered');
  return props;
};

const session = { roomCode: 'ABCD', seatIndex: 0, seatToken: 'token', seatCapacity: 4, hostSeatIndex: 0 };

beforeEach(() => {
  versionGate.isHardUpdateRequired = false;
  versionGate.isUpdatePending = false;
  versionGate.reloadToUpdate.mockResolvedValue(false);
  createOnlineRoomMock.mockResolvedValue(session);
  joinOnlineRoomMock.mockResolvedValue(session);
});

afterEach(() => {
  appShellCalls.length = 0;
  onlineScreenCalls.length = 0;
  inviteDialogCalls.length = 0;
  storedSession = null;
  window.history.replaceState(null, '', '/');
  vi.clearAllMocks();
});

describe('App online start handlers and pending updates', () => {
  it('creates the room when no update is pending', async () => {
    render(<App />);

    await act(async () => {
      await lastShellProps().onStartOnlineGame();
    });

    expect(versionGate.reloadToUpdate).not.toHaveBeenCalled();
    expect(createOnlineRoomMock).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(onlineScreenCalls.length).toBeGreaterThan(0);
    });
  });

  it('applies a pending update and aborts the start when the reload commits', async () => {
    versionGate.isUpdatePending = true;
    versionGate.reloadToUpdate.mockResolvedValue(true);

    render(<App />);

    await act(async () => {
      await lastShellProps().onStartOnlineGame();
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalled();
    expect(createOnlineRoomMock).not.toHaveBeenCalled();
    expect(onlineScreenCalls).toHaveLength(0);
  });

  it('still creates the room when the pending update has no staged worker (reload no-op)', async () => {
    versionGate.isUpdatePending = true;
    versionGate.reloadToUpdate.mockResolvedValue(false);

    render(<App />);

    await act(async () => {
      await lastShellProps().onStartOnlineGame();
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalled();
    expect(createOnlineRoomMock).toHaveBeenCalledTimes(1);
  });

  it('applies a deferred hard update instead of contacting the server', async () => {
    versionGate.isHardUpdateRequired = true;

    render(<App />);

    await act(async () => {
      await lastShellProps().onStartOnlineGame();
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalledWith(FORCE_UPDATE);
    expect(createOnlineRoomMock).not.toHaveBeenCalled();
  });

  it('applies a deferred hard update instead of joining a room', async () => {
    versionGate.isHardUpdateRequired = true;

    render(<App />);

    await act(async () => {
      await lastShellProps().onJoinOnlineGame('ABCD');
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalledWith(FORCE_UPDATE);
    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
  });

  it('applies a deferred hard update instead of starting a fresh local game', async () => {
    versionGate.isHardUpdateRequired = true;

    render(<App />);
    versionGate.reloadToUpdate.mockClear();

    act(() => {
      lastShellProps().onStartLocalGame();
    });

    // ForcedUpdateOverlay is not rendered in local mode, so this handler is the
    // only escape a stuck client has — it must force rather than no-op.
    expect(versionGate.reloadToUpdate).toHaveBeenCalledTimes(1);
    expect(versionGate.reloadToUpdate).toHaveBeenCalledWith(FORCE_UPDATE);
  });

  it('gates joining a room on the pending update the same way as creating one', async () => {
    versionGate.isUpdatePending = true;
    versionGate.reloadToUpdate.mockResolvedValue(true);

    render(<App />);

    await act(async () => {
      await lastShellProps().onJoinOnlineGame('ABCD');
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalled();
    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
  });

  it('joins the room once the pending update turns out to be a no-op', async () => {
    versionGate.isUpdatePending = true;
    versionGate.reloadToUpdate.mockResolvedValue(false);

    render(<App />);

    await act(async () => {
      await lastShellProps().onJoinOnlineGame('ABCD');
    });

    expect(joinOnlineRoomMock).toHaveBeenCalledWith('ABCD');
    await waitFor(() => {
      expect(onlineScreenCalls.length).toBeGreaterThan(0);
    });
  });

  it('fires a fire-and-forget reload from the update-now callback', async () => {
    render(<App />);

    act(() => {
      lastShellProps().onUpdateNow?.();
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalledTimes(1);
    expect(versionGate.reloadToUpdate).toHaveBeenCalledWith(FORCE_UPDATE);
  });

  it('fires the reload alongside starting a fresh local game while an update is pending', async () => {
    versionGate.isUpdatePending = true;

    render(<App />);
    versionGate.applyUpdateOnceForCurrentTarget.mockClear();
    versionGate.reloadToUpdate.mockClear();

    act(() => {
      lastShellProps().onStartLocalGame();
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalledTimes(1);
    // A soft update is not blocking, so this path must stay a no-op when nothing
    // is staged rather than nuking caches on every "New Game" press.
    expect(versionGate.reloadToUpdate).toHaveBeenCalledWith();
    // The local start is not aborted — a lagging service worker must not leave
    // the "New Game" button stuck.
    expect(appShellCalls.length).toBeGreaterThan(0);
  });
});

interface CapturedOnlineScreenProps {
  onAcceptRematch: (acceptance: {
    announced: boolean;
    expectedPlayerCount: number;
    roomCode: string;
    session: typeof session | null;
  }) => Promise<void>;
  onStartLocalGame: () => void;
  rematch: { expectedPlayerCount: number } | null;
  releaseSeatRef: { current: (() => void) | null };
  session: typeof session;
}
const lastOnlineScreenProps = () => {
  const props = onlineScreenCalls.at(-1) as CapturedOnlineScreenProps | undefined;
  if (!props) throw new Error('OnlineGameScreen never rendered');
  return props;
};
const lastInviteProps = () => {
  const props = inviteDialogCalls.at(-1);
  if (!props) throw new Error('JoinInviteDialog never rendered');
  return props;
};

describe('App online rematch', () => {
  const rematchSession = { ...session, roomCode: 'KMP', seatToken: 'rematch-token' };

  const renderOnlineGame = async () => {
    render(<App />);
    await act(async () => {
      await lastShellProps().onStartOnlineGame();
    });
    await waitFor(() => {
      expect(onlineScreenCalls.length).toBeGreaterThan(0);
    });
    expect(lastOnlineScreenProps().rematch).toBeNull();
  };

  it('moves the host into the room it provisioned, without another request', async () => {
    await renderOnlineGame();

    await act(async () => {
      await lastOnlineScreenProps().onAcceptRematch({
        announced: true,
        expectedPlayerCount: 3,
        roomCode: 'KMP',
        session: rematchSession,
      });
    });

    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
    expect(saveOnlineSessionMock).toHaveBeenLastCalledWith(rematchSession);
    await waitFor(() => {
      expect(lastOnlineScreenProps().session).toBe(rematchSession);
    });
    expect(lastOnlineScreenProps().rematch).toEqual({ expectedPlayerCount: 3 });
  });

  it('joins the announced room by code for a guest', async () => {
    await renderOnlineGame();
    joinOnlineRoomMock.mockResolvedValue(rematchSession);

    await act(async () => {
      await lastOnlineScreenProps().onAcceptRematch({
        announced: true,
        expectedPlayerCount: 2,
        roomCode: 'KMP',
        session: null,
      });
    });

    expect(joinOnlineRoomMock).toHaveBeenCalledWith('KMP');
    await waitFor(() => {
      expect(lastOnlineScreenProps().session).toBe(rematchSession);
    });
    expect(lastOnlineScreenProps().rematch).toEqual({ expectedPlayerCount: 2 });
  });

  it('treats an unannounced room as a plain new game', async () => {
    await renderOnlineGame();

    await act(async () => {
      await lastOnlineScreenProps().onAcceptRematch({
        announced: false,
        expectedPlayerCount: 2,
        roomCode: 'KMP',
        session: rematchSession,
      });
    });

    await waitFor(() => {
      expect(lastOnlineScreenProps().session).toBe(rematchSession);
    });
    expect(lastOnlineScreenProps().rematch).toBeNull();
  });

  it('applies a required hard update instead of joining the rematch', async () => {
    // Boot straight into an online room (an invite to the stored session's
    // room) so the screen renders with the hard update already required.
    versionGate.isHardUpdateRequired = true;
    storedSession = { ...session, roomCode: 'KMP' };
    window.history.replaceState(null, '', '/?join=KMP');
    render(<App />);
    await waitFor(() => {
      expect(onlineScreenCalls.length).toBeGreaterThan(0);
    });

    await act(async () => {
      await lastOnlineScreenProps().onAcceptRematch({
        announced: true,
        expectedPlayerCount: 2,
        roomCode: 'KMP',
        session: null,
      });
    });

    expect(versionGate.reloadToUpdate).toHaveBeenCalledWith(FORCE_UPDATE);
    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
  });
});

describe('App invite links', () => {
  it('opens no invite without a join parameter', () => {
    render(<App />);
    expect(lastInviteProps().invite).toBeNull();
  });

  it('asks to confirm the invited room, then clears the link once joined', async () => {
    window.history.replaceState(null, '', '/?join=kmp');
    render(<App />);

    expect(lastInviteProps().invite).toEqual({ status: 'valid', roomCode: 'KMP' });
    await act(async () => {
      await lastInviteProps().onJoin('KMP');
    });

    expect(joinOnlineRoomMock).toHaveBeenCalledWith('KMP');
    expect(lastInviteProps().invite).toBeNull();
    await waitFor(() => {
      expect(window.location.search).toBe('');
    });
  });

  it('keeps the link when an update reload interrupts the join', async () => {
    versionGate.isUpdatePending = true;
    versionGate.reloadToUpdate.mockResolvedValue(true);
    window.history.replaceState(null, '', '/?join=KMP');
    render(<App />);

    await act(async () => {
      await lastInviteProps().onJoin('KMP');
    });

    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?join=KMP');
  });

  it('clears the link when the invite is dismissed', () => {
    window.history.replaceState(null, '', '/?join=LOL');
    render(<App />);

    expect(lastInviteProps().invite).toEqual({ status: 'invalid', rawCode: 'LOL' });
    act(() => {
      lastInviteProps().onDismiss();
    });

    expect(lastInviteProps().invite).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('resumes the stored session at boot without asking', async () => {
    storedSession = { ...session, roomCode: 'KMP' };
    render(<App />);

    await waitFor(() => {
      expect(lastOnlineScreenProps().session).toBe(storedSession);
    });
    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
  });

  it('re-enters the stored seat instead of reserving a second one when its code is typed again', async () => {
    // A link to another room keeps the stored session on the banner, so the
    // player can still type the stored room's code by hand.
    storedSession = { ...session, roomCode: 'KMP' };
    window.history.replaceState(null, '', '/?join=ABC');
    render(<App />);

    await act(async () => {
      await lastShellProps().onJoinOnlineGame('kmp');
    });

    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(lastOnlineScreenProps().session).toBe(storedSession);
    });
  });

  it('offers, rather than resumes, a seat another tab is playing, and leaves it to that tab', async () => {
    storedSession = { ...session, roomCode: 'KMP' };
    window.localStorage.setItem(
      `skipbo_online_session_claim:${session.seatToken}`,
      JSON.stringify({ at: Date.now(), seatToken: session.seatToken, tabId: 'other-tab' }),
    );
    try {
      render(<App />);
      expect(onlineScreenCalls).toHaveLength(0);

      // « Nouvelle partie » here must not take the seat from the other tab.
      act(() => {
        lastShellProps().onStartLocalGame();
      });
      expect(clearOnlineSessionMock).not.toHaveBeenCalled();
    } finally {
      window.localStorage.clear();
    }
  });

  it('leaves the stored online session when a local game is started', async () => {
    storedSession = { ...session, roomCode: 'KMP' };
    render(<App />);
    await waitFor(() => {
      expect(onlineScreenCalls.length).toBeGreaterThan(0);
    });
    const shellRendersBefore = appShellCalls.length;
    const releaseSeat = vi.fn();
    lastOnlineScreenProps().releaseSeatRef.current = releaseSeat;

    act(() => {
      lastOnlineScreenProps().onStartLocalGame();
    });

    // The relay is told too, or the seat would stay reserved for nobody.
    expect(releaseSeat).toHaveBeenCalledTimes(1);

    // Only this seat: another tab may have stored a different room since.
    expect(clearOnlineSessionMock).toHaveBeenCalledWith(expect.objectContaining({ roomCode: 'KMP' }));
    // The local screen (the only AppShell here: the online screen is mocked) is back.
    expect(appShellCalls.length).toBeGreaterThan(shellRendersBefore);
  });

  it('resumes the stored session when the link targets its room', async () => {
    storedSession = { ...session, roomCode: 'KMP' };
    window.history.replaceState(null, '', '/?join=KMP');
    render(<App />);

    expect(lastInviteProps().invite).toBeNull();
    await waitFor(() => {
      expect(lastOnlineScreenProps().session).toBe(storedSession);
    });
    expect(joinOnlineRoomMock).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });
});
