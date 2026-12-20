import { defineConfig, devices } from '@playwright/test';
import type { PlaywrightTestConfig } from '@playwright/test';
import { readEnv } from '@starter/runtime';

const env = readEnv();
const baseURL = env['E2E_WEB_URL'] ?? 'http://127.0.0.1:3000';
const isCI = Boolean(env['CI']);

const config: PlaywrightTestConfig = {
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'journeys',
      testMatch: /journeys\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'smoke',
      testMatch: /smoke\.spec\.ts/,
      grep: /@smoke/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
};

if (isCI) {
  config.workers = 2;
}

if (!env['E2E_WEB_URL']) {
  config.webServer = {
    command: 'pnpm --filter @starter/web dev -- --host 127.0.0.1 --port 3000',
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 60_000,
  };
}

export default defineConfig(config);
