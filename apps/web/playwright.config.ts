import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const baseURL = `http://127.0.0.1:${port}`;

// Visual baselines are rendered on Linux only (`*-linux.png`): CI and the
// update workflow run inside the official Playwright image, and Linux cloud
// sessions run natively. Elsewhere (macOS, Windows) font rasterisation differs
// too much to compare, so screenshot assertions are skipped and the rest of
// each test still runs. To check or refresh baselines from a Mac, use
// `pnpm test:visual:docker` / `pnpm test:visual:update:docker`.
const ignoreSnapshots = process.platform !== 'linux';
if (ignoreSnapshots && !process.env.PLAYWRIGHT_QUIET_SNAPSHOTS) {
  process.env.PLAYWRIGHT_QUIET_SNAPSHOTS = '1'; // workers re-load this file
  console.warn(
    `[playwright] Screenshot assertions skipped on ${process.platform}: baselines are Linux-only. ` +
      'Run `pnpm test:visual:docker` to check them.',
  );
}

export default defineConfig({
  testDir: './tests/ui',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  ignoreSnapshots,
  expect: {
    // Allow up to ~1.5% pixel drift to absorb the small antialiasing and
    // fallback-font differences between the Playwright Docker image and a
    // Linux cloud VM running Chromium natively. Real theme regressions are
    // typically several percent and still fail.
    toHaveScreenshot: { maxDiffPixelRatio: 0.015 },
  },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium-desktop',
      grep: /@desktop/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'chromium-mobile',
      grep: /@mobile/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
