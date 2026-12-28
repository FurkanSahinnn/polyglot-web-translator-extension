import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

/** Set by some development containers that come with a browser of their own. */
const PREINSTALLED = '/opt/pw-browsers/chromium';

export default defineConfig<{ chromiumPath: string | undefined }>({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/support/prepare.ts',
  // Every test has its own browser, home folder and bridge.
  fullyParallel: true,
  // Each one is a browser plus the bridge and its tools.
  workers: process.env.CI ? 2 : 4,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    chromiumPath: existsSync(PREINSTALLED) ? PREINSTALLED : undefined
  }
});
