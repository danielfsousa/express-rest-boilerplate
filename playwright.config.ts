import { defineConfig, devices } from '@playwright/test';
import type { PlaywrightTestConfig } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readEnv } from '@starter/runtime';

const env = readEnv();
const baseURL = env['E2E_WEB_URL'] ?? getPortlessUrl('web');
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
    command: 'portless run --name web vp dev apps/web',
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 60_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  };
}

export default defineConfig(config);

function getPortlessUrl(name: string): string {
  return execFileSync('portless', ['get', name], { encoding: 'utf8' }).trim();
}
