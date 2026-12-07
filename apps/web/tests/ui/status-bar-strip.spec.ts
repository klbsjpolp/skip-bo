import { expect, test, type Page } from '@playwright/test';

import { gotoFixture } from './helpers.ts';

/* The strip that stops the iOS 27 status-bar blur (see `.status-bar-strip` in
   styles/base.css) only applies to installed apps. Chromium can neither be
   launched in `display-mode: standalone` from Playwright nor emulate it over
   CDP, so the standalone case finds the shipped `@media (display-mode:
   standalone)` rule in the CSSOM and applies its body unconditionally. That
   checks the real declarations (and the theme colour they resolve to), not a
   copy of them kept in this test. */
const emulateStandalone = async (page: Page) => {
  const standaloneCss = await page.evaluate(() => {
    const found: string[] = [];
    const walk = (rules: CSSRuleList) => {
      for (const rule of Array.from(rules)) {
        if (
          rule instanceof CSSMediaRule &&
          rule.conditionText === '(display-mode: standalone)' &&
          rule.cssText.includes('.status-bar-strip')
        ) {
          found.push(...Array.from(rule.cssRules, (inner) => inner.cssText));
        } else if ('cssRules' in rule) {
          walk((rule as CSSGroupingRule).cssRules);
        }
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      walk(sheet.cssRules);
    }
    return found.join('\n');
  });

  expect(standaloneCss).toContain('.status-bar-strip');
  await page.addStyleTag({ content: standaloneCss });
};

const readStrip = (page: Page) =>
  page.locator('.status-bar-strip').evaluate((strip) => {
    const style = getComputedStyle(strip);
    const rect = strip.getBoundingClientRect();
    return {
      display: style.display,
      position: style.position,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      pointerEvents: style.pointerEvents,
      backgroundClip: style.backgroundClip,
      backgroundColor: style.backgroundColor,
      bodyBackgroundColor: getComputedStyle(document.body).backgroundColor,
    };
  });

test.describe('iOS status-bar strip', () => {
  test('@mobile stays out of the page in a browser tab', async ({ page }) => {
    await gotoFixture(page, 'ready-human', 'theme-midnight');

    expect((await readStrip(page)).display).toBe('none');
  });

  test('@mobile pins an invisible, theme-tinted strip to the top when installed', async ({ page }) => {
    await gotoFixture(page, 'ready-human', 'theme-midnight');
    await emulateStandalone(page);

    const strip = await readStrip(page);
    expect(strip.display).toBe('block');
    expect(strip.position).toBe('fixed');
    expect(strip.top).toBe(0);
    expect(strip.width).toBe(page.viewportSize()!.width);
    expect(strip.height).toBe(11);
    expect(strip.pointerEvents).toBe('none');
    // Clipped to its (absent) text, so the page never shows it…
    expect(strip.backgroundClip).toBe('text');
    // …while iOS still reads this colour for the status bar.
    expect(strip.backgroundColor).toBe(strip.bodyBackgroundColor);
    expect(strip.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('@mobile does not push the toolbar down when installed', async ({ page }) => {
    await gotoFixture(page, 'ready-human', 'theme-midnight');
    const before = await page.getByTestId('app-main').boundingBox();

    await emulateStandalone(page);
    const after = await page.getByTestId('app-main').boundingBox();

    expect(after!.y).toBe(before!.y);
  });
});
