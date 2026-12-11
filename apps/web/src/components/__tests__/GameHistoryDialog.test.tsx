import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { GameHistoryDialog } from '@/components/GameHistoryDialog';
import type { GameStatsPlayer, GameStatsRecord } from '@/monitoring/gameStats';
import { appendGameStatsRecord, loadGameStatsHistory } from '@/state/gameStatsHistory';

const player = (index: number, name: string, overrides: Partial<GameStatsPlayer> = {}): GameStatsPlayer => ({
  index,
  name,
  isAI: false,
  startStock: 10,
  leftoverStock: 3,
  cardsCleared: 7,
  turns: 5,
  playTimeMs: 60_000,
  isWinner: false,
  ...overrides,
});

const localGame = (
  id: string,
  endedAt: string,
  won: boolean,
  options: Partial<GameStatsRecord> & { opponents?: number } = {},
): GameStatsRecord => {
  const { opponents = 1, ...overrides } = options;
  const players = [
    player(0, 'Joueur', { isWinner: won, leftoverStock: won ? 0 : 2 }),
    ...Array.from({ length: opponents }, (_, index) =>
      player(index + 1, opponents > 1 ? `IA ${index + 1}` : 'IA', { isAI: true, isWinner: !won && index === 0 }),
    ),
  ];
  return {
    id,
    schemaVersion: 2,
    appVersion: 'vTEST',
    mode: 'local',
    startedAt: new Date(Date.parse(endedAt) - 120_000).toISOString(),
    endedAt,
    durationMs: 120_000,
    totalTurns: 10,
    playerCount: players.length,
    stockSize: 10,
    winnerIndex: won ? 0 : 1,
    winnerName: won ? 'Joueur' : players[1].name,
    winnerIsAI: !won,
    players,
    viewerIndex: 0,
    aiDifficulty: 'hard',
    ...overrides,
  };
};

const onlineGame: GameStatsRecord = {
  ...localGame('online', '2026-03-04T12:00:00.000Z', false),
  mode: 'online',
  aiDifficulty: undefined,
  winnerIndex: 0,
  winnerName: 'Alice',
  winnerIsAI: false,
  viewerIndex: 1,
  players: [
    player(0, 'Alice', { seatIndex: 0, isWinner: true, leftoverStock: 0 }),
    player(1, 'Bob', { seatIndex: 1, leftoverStock: 6 }),
  ],
};

const openDialog = () => fireEvent.click(screen.getByTestId('game-history-trigger'));
const dialog = () => screen.getByTestId('game-history-dialog');
const tile = (testId: string) => screen.getByTestId(testId).lastElementChild?.textContent;

beforeEach(() => {
  localStorage.clear();
});

describe('GameHistoryDialog', () => {
  it('has an accessible toolbar trigger and stays closed until pressed', () => {
    render(<GameHistoryDialog />);
    expect(screen.getByRole('button', { name: 'Historique des parties' })).toBeTruthy();
    expect(screen.queryByTestId('game-history-dialog')).toBeNull();
  });

  it('shows an empty state with no recorded game', () => {
    render(<GameHistoryDialog />);
    openDialog();

    expect(within(dialog()).getByTestId('game-history-empty')).toBeTruthy();
    expect(within(dialog()).queryByTestId('game-history-clear')).toBeNull();
  });

  it('summarises the games and lists them newest first', () => {
    appendGameStatsRecord(localGame('l1', '2026-03-01T12:00:00.000Z', true));
    appendGameStatsRecord(localGame('l2', '2026-03-02T12:00:00.000Z', false, { opponents: 2, aiDifficulty: 'easy' }));
    appendGameStatsRecord(localGame('l3', '2026-03-03T12:00:00.000Z', true));
    appendGameStatsRecord(onlineGame);

    render(<GameHistoryDialog />);
    openDialog();

    expect(tile('stat-games-played')).toBe('4');
    expect(tile('stat-wins')?.replace(/\p{Zs}/gu, ' ')).toBe('2 · 50 %');
    expect(tile('stat-current-streak')).toBe('0');
    expect(tile('stat-best-streak')).toBe('1');
    expect(tile('stat-fastest-win')).toBe('2 min 00 s');

    const rows = within(dialog()).getAllByTestId('game-history-entry');
    expect(rows.map((row) => row.getAttribute('data-outcome'))).toEqual(['loss', 'win', 'loss', 'win']);
    expect(rows[0].textContent).toContain('En ligne · Alice');
    expect(rows[0].textContent).toContain('6 cartes restantes');
    expect(rows[2].textContent).toContain('Local vs IA · 2 IA · Facile');
  });

  it('filters by mode, then by opponents and difficulty for local games', () => {
    appendGameStatsRecord(localGame('l1', '2026-03-01T12:00:00.000Z', true));
    appendGameStatsRecord(localGame('l2', '2026-03-02T12:00:00.000Z', false, { opponents: 2, aiDifficulty: 'easy' }));
    appendGameStatsRecord(onlineGame);

    render(<GameHistoryDialog />);
    openDialog();

    // Local-only filters are hidden until the local mode is chosen.
    expect(screen.queryByTestId('game-history-filter-opponents')).toBeNull();

    fireEvent.click(within(screen.getByTestId('game-history-filter-mode')).getByRole('button', { name: 'En ligne' }));
    expect(screen.getAllByTestId('game-history-entry')).toHaveLength(1);

    fireEvent.click(
      within(screen.getByTestId('game-history-filter-mode')).getByRole('button', { name: 'Local vs IA' }),
    );
    expect(screen.getAllByTestId('game-history-entry')).toHaveLength(2);

    fireEvent.click(within(screen.getByTestId('game-history-filter-opponents')).getByRole('button', { name: '2 IA' }));
    expect(screen.getAllByTestId('game-history-entry')).toHaveLength(1);

    // 2 opponents at Difficile: nothing matches.
    fireEvent.click(
      within(screen.getByTestId('game-history-filter-difficulty')).getByRole('button', { name: 'Difficile' }),
    );
    expect(screen.getByTestId('game-history-filter-empty')).toBeTruthy();
    expect(screen.queryByTestId('game-history-summary')).toBeNull();
  });

  it('opens a game detail and comes back to the list', () => {
    appendGameStatsRecord(onlineGame);

    render(<GameHistoryDialog />);
    openDialog();
    fireEvent.click(screen.getByTestId('game-history-entry'));

    const detail = screen.getByTestId('game-history-detail');
    expect(within(detail).getByText('Bob')).toBeTruthy();
    // The viewer of an online game is marked.
    expect(within(detail).getByText('(vous)')).toBeTruthy();

    fireEvent.click(screen.getByTestId('game-history-back'));
    expect(screen.queryByTestId('game-history-detail')).toBeNull();
    expect(screen.getByTestId('game-history-list')).toBeTruthy();
  });

  it('clears the history only after confirmation', () => {
    appendGameStatsRecord(localGame('l1', '2026-03-01T12:00:00.000Z', true));

    render(<GameHistoryDialog />);
    openDialog();

    fireEvent.click(screen.getByTestId('game-history-clear'));
    fireEvent.click(within(screen.getByTestId('game-history-clear-confirm')).getByRole('button', { name: 'Annuler' }));
    expect(loadGameStatsHistory()).toHaveLength(1);

    fireEvent.click(screen.getByTestId('game-history-clear'));
    fireEvent.click(screen.getByTestId('game-history-clear-confirm-button'));

    expect(loadGameStatsHistory()).toEqual([]);
    expect(screen.getByTestId('game-history-empty')).toBeTruthy();
  });

  it('re-reads the history each time it opens', () => {
    render(<GameHistoryDialog />);
    openDialog();
    expect(screen.getByTestId('game-history-empty')).toBeTruthy();

    fireEvent.keyDown(dialog(), { key: 'Escape' });
    appendGameStatsRecord(localGame('l1', '2026-03-01T12:00:00.000Z', true));
    openDialog();

    expect(screen.getAllByTestId('game-history-entry')).toHaveLength(1);
  });
});
