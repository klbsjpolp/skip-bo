import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectScreenshotIfBaselineExists, gotoFixture } from './helpers.ts';

// The history renders dates with the local locale and timezone: pin the
// timezone so the baseline is deterministic (generated on macOS for CI).
test.use({ timezoneId: 'Europe/Paris' });

const player = (index: number, name: string, isAI: boolean, leftoverStock: number, extra: object = {}) => ({
  index,
  name,
  isAI,
  startStock: 30,
  leftoverStock,
  cardsCleared: 30 - leftoverStock,
  turns: 12,
  playTimeMs: 240_000,
  isWinner: leftoverStock === 0,
  ...extra,
});

const game = (id: string, endedAt: string, durationMs: number, extra: object) => ({
  id,
  schemaVersion: 2,
  appVersion: 'v1.0.0',
  startedAt: new Date(Date.parse(endedAt) - durationMs).toISOString(),
  endedAt,
  durationMs,
  totalTurns: 24,
  stockSize: 30,
  viewerIndex: 0,
  ...extra,
});

// Oldest first, as the history stores them. The last record is a v1 online
// record (no viewerIndex, no seats): its result must show as the winner's name.
const seededHistory = {
  version: 1,
  games: [
    game('g1', '2026-03-01T18:00:00.000Z', 480_000, {
      mode: 'local',
      playerCount: 2,
      aiDifficulty: 'hard',
      winnerIndex: 0,
      winnerName: 'Joueur',
      winnerIsAI: false,
      players: [player(0, 'Joueur', false, 0), player(1, 'IA', true, 6)],
    }),
    game('g2', '2026-03-02T18:00:00.000Z', 720_000, {
      mode: 'local',
      playerCount: 4,
      aiDifficulty: 'easy',
      winnerIndex: 2,
      winnerName: 'IA 2',
      winnerIsAI: true,
      players: [
        player(0, 'Joueur', false, 4),
        player(1, 'IA 1', true, 9),
        player(2, 'IA 2', true, 0),
        player(3, 'IA 3', true, 11),
      ],
    }),
    game('g3', '2026-03-03T18:00:00.000Z', 600_000, {
      mode: 'online',
      playerCount: 2,
      viewerIndex: 1,
      winnerIndex: 1,
      winnerName: 'Bob',
      winnerIsAI: false,
      players: [player(0, 'Alice', false, 3, { seatIndex: 0 }), player(1, 'Bob', false, 0, { seatIndex: 1 })],
    }),
    {
      ...game('g4', '2026-03-04T18:00:00.000Z', 540_000, {
        schemaVersion: 1,
        mode: 'online',
        playerCount: 2,
        winnerIndex: 0,
        winnerName: 'Carol',
        winnerIsAI: false,
        players: [player(0, 'Carol', false, 0), player(1, 'Dan', false, 5)],
      }),
      viewerIndex: undefined,
    },
  ],
};

const seedHistory = async (page: Page, history: unknown) => {
  await page.addInitScript((value) => {
    window.localStorage.setItem('skipbo_game_stats', value);
  }, JSON.stringify(history));
};

const openHistoryDialog = async (page: Page): Promise<Locator> => {
  await page.getByTestId('game-history-trigger').click();
  const dialog = page.getByTestId('game-history-dialog');
  await expect(dialog).toBeVisible();
  return dialog;
};

test.describe('Game history dialog', () => {
  for (const project of ['desktop', 'mobile'] as const) {
    test(`@${project} summarises and lists the recorded games`, async ({ page }, testInfo) => {
      await seedHistory(page, seededHistory);
      await gotoFixture(page, 'ready-human', 'theme-azulejos');

      await expect(page.getByRole('button', { name: 'Historique des parties' })).toBeVisible();
      const dialog = await openHistoryDialog(page);

      await expect(dialog.getByTestId('stat-games-played')).toContainText('4');
      await expect(dialog.getByTestId('stat-best-streak')).toContainText('1');
      const rows = dialog.getByTestId('game-history-entry');
      await expect(rows).toHaveCount(4);
      await expect(rows.first()).toContainText('Gagnant : Carol');
      await expect(rows.nth(1)).toHaveAttribute('data-outcome', 'win');
      await expect(rows.nth(2)).toContainText('3 IA · Facile');

      await expectScreenshotIfBaselineExists(dialog, testInfo, `game-history-dialog-${project}.png`, {
        animations: 'disabled',
      });

      // Local-only filters.
      await dialog.getByTestId('game-history-filter-mode').getByRole('button', { name: 'Local' }).click();
      await expect(rows).toHaveCount(2);
      await dialog.getByTestId('game-history-filter-opponents').getByRole('button', { name: '3 adversaires' }).click();
      await expect(rows).toHaveCount(1);

      // Per-game detail and back.
      await rows.first().click();
      await expect(dialog.getByTestId('game-history-detail').locator('tbody tr')).toHaveCount(4);
      await dialog.getByTestId('game-history-back').click();
      await expect(dialog.getByTestId('game-history-list')).toBeVisible();
    });
  }

  test('@desktop shows the empty state and clears the history after confirmation', async ({ page }) => {
    await seedHistory(page, { version: 1, games: [seededHistory.games[0]] });
    await gotoFixture(page, 'ready-human', 'theme-azulejos');
    const dialog = await openHistoryDialog(page);

    await dialog.getByTestId('game-history-clear').click();
    await dialog.getByTestId('game-history-clear-confirm-button').click();
    await expect(dialog.getByTestId('game-history-empty')).toBeVisible();
    expect(await page.evaluate(() => window.localStorage.getItem('skipbo_game_stats'))).toBeNull();
  });
});
