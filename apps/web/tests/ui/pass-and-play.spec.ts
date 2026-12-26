import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow, gotoApp } from './helpers.ts';

/** Several humans on one device: the board turns to each, hand face down until they ask to see it. */

const startGame = async (page: Page, humans: number, ais: number) => {
  await gotoApp(page);
  await page.getByTestId('new-game-trigger').click();
  await page.getByTestId(`new-game-human-opponent-count-${humans}`).click();
  await page.getByTestId(`new-game-opponent-count-${ais}`).click();
  await page.getByTestId('new-game-start-local').click();
  await expect(page.getByTestId('new-game-dialog')).toBeHidden();
};

test.describe('Pass and play', () => {
  for (const viewport of ['@desktop', '@mobile'] as const) {
    test(`${viewport} two humans hand the device over, each turning their hand up`, async ({ page }) => {
      await startGame(page, 1, 0);

      const localArea = page.getByTestId('local-player-area');
      const faceUp = localArea.locator('.hand-area .card .card-number');
      const faceDown = localArea.locator('.hand-area .card .back');
      const reveal = page.getByTestId('reveal-hand');

      for (const player of ['Joueur 1', 'Joueur 2', 'Joueur 1']) {
        await expect(reveal).toHaveAccessibleName(`${player} : révéler ma main`);
        await expect(localArea).toContainText(player);
        await expect(faceUp).toHaveCount(0);
        await expect(faceDown).not.toHaveCount(0);
        await expect(page.getByTestId('hint-button')).toBeDisabled();
        await expectNoHorizontalOverflow(page);

        await reveal.click();
        await expect(reveal).toBeHidden();
        await expect(faceUp).toHaveCount(5);
        await expect(faceDown).toHaveCount(0);

        await localArea.locator('.hand-area [data-card-index="0"] .card').click();
        await localArea.locator('.discard-pile-stack[data-pile-index="0"]').click();
      }
      await expect(page.getByTestId('game-message')).toHaveText('Tour de Joueur 1 terminé. Tour de Joueur 2');
    });
  }

  test('@desktop humans and an AI share a table', async ({ page }) => {
    test.setTimeout(90_000);
    await startGame(page, 1, 1);

    // This screen has room for large opponents, each a full area led by its name.
    const names = page.getByTestId('remote-seats').locator('.content-layer > h2');
    const localArea = page.getByTestId('local-player-area');
    await expect(names).toHaveText(['Joueur 2', 'IA']);

    for (const nextNames of [
      ['IA', 'Joueur 1'],
      ['Joueur 2', 'IA'],
    ]) {
      await page.getByTestId('reveal-hand').click();
      await localArea.locator('.hand-area [data-card-index="0"] .card').click();
      await localArea.locator('.discard-pile-stack[data-pile-index="0"]').click();
      await expect(page.getByTestId('reveal-hand')).toBeVisible({ timeout: 60_000 });
      await expect(names).toHaveText(nextNames);
    }
  });
});
