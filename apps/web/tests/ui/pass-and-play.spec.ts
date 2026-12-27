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

  for (const [label, humans] of [
    ['@desktop heads-up', 1],
    ['@mobile heads-up', 1],
    ['@desktop three-seat', 2],
    ['@mobile three-seat', 2],
  ] as const) {
    test(`${label} hand turns down, areas fly, then the reveal is offered`, async ({ page }) => {
      await startGame(page, humans, 0);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.getByTestId('reveal-hand').click();
      const localArea = page.getByTestId('local-player-area');
      await localArea.locator('.hand-area [data-card-index="0"] .card').click();

      // Follow every frame of the handoff from inside the page.
      await page.evaluate(() => {
        const frames: string[] = [];
        let strayed = false;
        const hand = document.querySelector('[data-testid="local-player-area"] .hand-area')!;
        const watch = () => {
          const areas = [...document.querySelectorAll('.player-area')];
          const moving = (elements: Element[], property: 'scale' | 'translate') =>
            elements.filter((element) => getComputedStyle(element)[property] !== 'none').length;
          const reveal = document.querySelector('[data-testid="reveal-hand"]') !== null;
          const flying = moving(areas, 'translate');
          const turning = moving([...hand.querySelectorAll('.card')], 'scale') > 0;
          const faces = hand.querySelector('.card-number') ? 'up' : 'down';
          const frame = flying
            ? `fly ${flying} ${faces}${reveal ? ' reveal' : ''}`
            : turning
              ? `turn ${faces}${reveal ? ' reveal' : ''}`
              : reveal
                ? `reveal ${faces}`
                : '';
          if (frame && frames.at(-1) !== frame) frames.push(frame);
          strayed ||= areas.some((area) => {
            const { left, right } = area.getBoundingClientRect();
            return left < 0 || right > document.documentElement.clientWidth;
          });
          if (!frame.startsWith('reveal')) requestAnimationFrame(watch);
          else Object.assign(window, { handoff: { frames, strayed } });
        };
        requestAnimationFrame(watch);
      });
      await localArea.locator('.discard-pile-stack[data-pile-index="0"]').click();

      const handoff = await page.waitForFunction(
        () => (window as unknown as { handoff?: { frames: string[]; strayed: boolean } }).handoff,
      );
      const { frames, strayed } = await handoff.jsonValue();
      expect(strayed).toBe(false);
      // Each half of the turn-over is short enough for a slow runner to paint no frame of it.
      const phases = ['turn up', 'turn down', `fly ${humans + 1} down`, 'reveal down'];
      expect(phases.filter((phase) => !phase.startsWith('turn') || frames.includes(phase))).toEqual(frames);
      await expect(localArea).toContainText('Joueur 2');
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
