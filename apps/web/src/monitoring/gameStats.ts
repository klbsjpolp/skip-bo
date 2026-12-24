/**
 * Game-stats recording: a small, side-effect-free tracker that watches the
 * game-state stream and produces one {@link GameStatsRecord} per finished game.
 *
 * It deliberately lives outside `game-core`: timing depends on the wall clock
 * (a side input that would make the pure reducer non-deterministic), and every
 * field it needs — turn owner, winner, per-player stock counts, the configured
 * stock size — is already present in both the local `GameState` and the online
 * redacted `ClientGameView`. So the same tracker drives local and online play
 * without touching the reducer or the relay protocol.
 *
 * The tracker takes explicit `now` timestamps so its turn-counting and
 * play-time arithmetic can be unit-tested deterministically; the React hook
 * that owns it injects `Date.now()` and tab-visibility changes.
 *
 * `setHidden` pauses both the active player's segment and the overall
 * duration in lockstep, so `durationMs` always equals the sum of every
 * player's `playTimeMs` — hidden time simply doesn't happen. Online games
 * never call `setHidden` (see `useGameStatsRecorder`): a guest's own tab
 * visibility says nothing about whether the game itself is paused, since
 * other seats keep playing regardless.
 *
 * Schema history (persisted records are parsed forgivingly by
 * `gameStatsHistory`, so every field added after v1 is optional):
 * - v1: the original record.
 * - v2: `viewerIndex` (which player is this device's), `aiDifficulty` (local
 *   games), and per-player `seatIndex` (online games).
 */

import type { AiDifficulty } from '@/ai/aiDifficulty';

export const GAME_STATS_SCHEMA_VERSION = 2;

export type GameStatsMode = 'local' | 'online';

/** A single player's line in a finished-game record. */
export interface GameStatsPlayer {
  /** Player-array index in the recorder's perspective (seat order on the host). */
  index: number;
  /** Online room seat of this player (v2+, online only). */
  seatIndex?: number;
  name: string;
  isAI: boolean;
  /** Stock cards at the start of the game (= configured stock size). */
  startStock: number;
  /** Stock cards left at the end (the winner is always 0). */
  leftoverStock: number;
  /** Stock cards cleared during the game (`startStock - leftoverStock`). */
  cardsCleared: number;
  /** Number of turns this player took. */
  turns: number;
  /** Accumulated foreground wall-clock time spent on this player's turns. */
  playTimeMs: number;
  isWinner: boolean;
}

/** One finished game, persisted locally and reported to central analytics. */
export interface GameStatsRecord {
  id: string;
  schemaVersion: number;
  /** App version the game was played on (e.g. `v2.10.1`). */
  appVersion: string;
  mode: GameStatsMode;
  /** ISO-8601 instant the first turn began. */
  startedAt: string;
  /** ISO-8601 instant the game ended. */
  endedAt: string;
  durationMs: number;
  /** Total turns taken across all players. */
  totalTurns: number;
  playerCount: number;
  /** Configured stock size (cards each player started with). */
  stockSize: number;
  winnerIndex: number | null;
  winnerName: string | null;
  winnerIsAI: boolean | null;
  players: GameStatsPlayer[];
  /**
   * Index in `players` of the player who used this device, or `null` when it
   * cannot be told (a v1 online record: a guest stored the host's record
   * verbatim, so index 0 was the host, not the guest; or a local game shared
   * by several humans). v2+.
   */
  viewerIndex?: number | null;
  /** AI difficulty of a local game (v2+, local only). */
  aiDifficulty?: AiDifficulty;
}

/** Per-player slice of a live snapshot fed to the tracker. */
export interface GameStatsPlayerSnapshot {
  name: string;
  isAI: boolean;
  /** Current stock-pile length. */
  leftoverStock: number;
  /** Online room seat, when the state carries one. */
  seatIndex?: number;
}

/** The minimal, mode-agnostic view of the game the tracker observes each tick. */
export interface GameStatsSnapshot {
  gameIsOver: boolean;
  currentPlayerIndex: number;
  winnerIndex: number | null;
  /** Configured stock size (cards each player started with). */
  stockSize: number;
  players: GameStatsPlayerSnapshot[];
}

export interface GameStatsTrackerOptions {
  appVersion: string;
  mode: GameStatsMode;
  /** AI difficulty of a local game, stored on the record. */
  aiDifficulty?: AiDifficulty;
  /** Invoked once with the finished record when a game ends. */
  onComplete: (record: GameStatsRecord) => void;
  /** Override the id generator (tests). Defaults to `crypto.randomUUID()`. */
  generateId?: () => string;
}

export interface GameStatsTracker {
  /** Feed the current game snapshot and the current wall-clock instant. */
  observe: (snapshot: GameStatsSnapshot, nowMs: number) => void;
  /** Pause/resume play-time and duration counting (e.g. while the tab is hidden). */
  setHidden: (hidden: boolean, nowMs: number) => void;
  /** Whether a game is currently being recorded. */
  isRecording: () => boolean;
}

interface PlayerAccumulator {
  name: string;
  isAI: boolean;
  seatIndex?: number;
  turns: number;
  playTimeMs: number;
}

interface OpenRecording {
  id: string;
  startedAtMs: number;
  stockSize: number;
  currentPlayerIndex: number;
  totalTurns: number;
  players: PlayerAccumulator[];
  /** Start of the running play-time segment, or null while paused/hidden. */
  segmentStartMs: number | null;
  /** Start of the current hidden span, or null while visible. */
  hiddenSinceMs: number | null;
  /** Accumulated hidden time, subtracted from wall-clock duration at finalize. */
  totalHiddenMs: number;
}

const defaultGenerateId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `game-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export function createGameStatsTracker(options: GameStatsTrackerOptions): GameStatsTracker {
  const generateId = options.generateId ?? defaultGenerateId;
  let open: OpenRecording | null = null;
  let hidden = false;

  /** Credit the running segment to the active player and stop counting. */
  const closeSegment = (nowMs: number): void => {
    if (open && open.segmentStartMs !== null) {
      const elapsed = nowMs - open.segmentStartMs;
      if (elapsed > 0) {
        open.players[open.currentPlayerIndex].playTimeMs += elapsed;
      }
      open.segmentStartMs = null;
    }
  };

  /** Begin counting for the active player if we are not paused. */
  const startSegment = (nowMs: number): void => {
    if (open && !hidden && open.segmentStartMs === null) {
      open.segmentStartMs = nowMs;
    }
  };

  const beginRecording = (snapshot: GameStatsSnapshot, nowMs: number): void => {
    open = {
      id: generateId(),
      startedAtMs: nowMs,
      stockSize: snapshot.stockSize,
      currentPlayerIndex: snapshot.currentPlayerIndex,
      totalTurns: 1,
      players: snapshot.players.map((player) => ({
        name: player.name,
        isAI: player.isAI,
        seatIndex: player.seatIndex,
        turns: 0,
        playTimeMs: 0,
      })),
      segmentStartMs: null,
      hiddenSinceMs: hidden ? nowMs : null,
      totalHiddenMs: 0,
    };
    // The opening player's first turn is already underway.
    if (open.players[snapshot.currentPlayerIndex]) {
      open.players[snapshot.currentPlayerIndex].turns = 1;
    }
    startSegment(nowMs);
  };

  /** Credit the running hidden span to the total and stop counting it. */
  const closeHiddenSpan = (nowMs: number): void => {
    if (open && open.hiddenSinceMs !== null) {
      const elapsed = nowMs - open.hiddenSinceMs;
      if (elapsed > 0) {
        open.totalHiddenMs += elapsed;
      }
      open.hiddenSinceMs = null;
    }
  };

  const finalize = (snapshot: GameStatsSnapshot, nowMs: number): void => {
    if (!open) return;
    closeSegment(nowMs);
    closeHiddenSpan(nowMs);

    const winnerIndex = snapshot.winnerIndex;
    const players: GameStatsPlayer[] = open.players.map((accumulator, index) => {
      const leftoverStock = Math.max(0, snapshot.players[index]?.leftoverStock ?? 0);
      return {
        index,
        ...(accumulator.seatIndex !== undefined ? { seatIndex: accumulator.seatIndex } : {}),
        name: accumulator.name,
        isAI: accumulator.isAI,
        startStock: open!.stockSize,
        leftoverStock,
        cardsCleared: Math.max(0, open!.stockSize - leftoverStock),
        turns: accumulator.turns,
        playTimeMs: accumulator.playTimeMs,
        isWinner: winnerIndex === index,
      };
    });

    const winner = winnerIndex !== null ? players[winnerIndex] : null;
    const record: GameStatsRecord = {
      id: open.id,
      schemaVersion: GAME_STATS_SCHEMA_VERSION,
      appVersion: options.appVersion,
      mode: options.mode,
      startedAt: new Date(open.startedAtMs).toISOString(),
      endedAt: new Date(nowMs).toISOString(),
      durationMs: Math.max(0, nowMs - open.startedAtMs - open.totalHiddenMs),
      totalTurns: open.totalTurns,
      playerCount: players.length,
      stockSize: open.stockSize,
      winnerIndex,
      winnerName: winner ? winner.name : null,
      winnerIsAI: winner ? winner.isAI : null,
      players,
      // The tracker observes the viewer's own state: the local human is player
      // 0, and an online view is recentred on the viewing seat. Several humans
      // sharing the device have no single viewer to credit a win or a loss to.
      viewerIndex: options.mode === 'local' && players.filter((player) => !player.isAI).length > 1 ? null : 0,
      ...(options.aiDifficulty && players.some((player) => player.isAI) ? { aiDifficulty: options.aiDifficulty } : {}),
    };

    open = null;
    options.onComplete(record);
  };

  return {
    observe(snapshot, nowMs) {
      if (!open) {
        // Only open a recording for a game still in progress; a finished
        // snapshot seen with no open recording means we missed the start
        // (e.g. a reload landed on the victory screen) — skip it.
        if (!snapshot.gameIsOver && snapshot.players.length > 0) {
          beginRecording(snapshot, nowMs);
        }
        return;
      }

      if (snapshot.gameIsOver) {
        finalize(snapshot, nowMs);
        return;
      }

      if (snapshot.currentPlayerIndex !== open.currentPlayerIndex) {
        closeSegment(nowMs);
        open.currentPlayerIndex = snapshot.currentPlayerIndex;
        open.totalTurns += 1;
        if (open.players[snapshot.currentPlayerIndex]) {
          open.players[snapshot.currentPlayerIndex].turns += 1;
        }
        startSegment(nowMs);
      }
    },

    setHidden(nextHidden, nowMs) {
      if (nextHidden === hidden) return;
      hidden = nextHidden;
      if (hidden) {
        closeSegment(nowMs);
        if (open) open.hiddenSinceMs = nowMs;
      } else {
        closeHiddenSpan(nowMs);
        startSegment(nowMs);
      }
    },

    isRecording() {
      return open !== null;
    },
  };
}

/**
 * Re-centres a record received from the online host on this device's seat.
 * The host's record is built from the host's own view (host = index 0); a
 * guest finds itself by room seat so its history credits the right player.
 * Without a matching seat the viewer is unknown (`null`), never guessed.
 */
export const withViewerSeat = (record: GameStatsRecord, seatIndex: number): GameStatsRecord => {
  const viewer = record.players.find((player) => player.seatIndex === seatIndex);
  return { ...record, viewerIndex: viewer ? viewer.index : null };
};
