import { test as testBase } from '@playwright/test';
import type { BrowserContext } from '@playwright/test';
import { getResponse } from 'msw';
import type { RequestHandler } from 'msw';
import { createAppMockHandlers } from '../apps/web/src/test/msw-handlers.ts';
import type {
  AppMockServerKit,
  AppMockState,
  CreateAppMockHandlersOptions,
} from '../apps/web/src/test/msw-handlers.ts';

export interface PlaywrightNetworkFixture {
  use: (...overrideHandlers: Array<RequestHandler>) => void;
  resetHandlers: () => void;
}

interface E2EFixtures {
  mockOptions: CreateAppMockHandlersOptions;
  mockKit: AppMockServerKit;
  mockState: AppMockState;
  network: PlaywrightNetworkFixture;
}

async function attachMswToContext(
  context: BrowserContext,
  initialHandlers: Array<RequestHandler>,
  apiOrigin: string,
): Promise<PlaywrightNetworkFixture> {
  let activeHandlers = [...initialHandlers];

  await context.route(`${apiOrigin}/**`, async (route) => {
    const pwReq = route.request();
    const method = pwReq.method();
    if (method === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': 'http://127.0.0.1:3000',
          'access-control-allow-credentials': 'true',
          'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
          'access-control-allow-headers':
            pwReq.headers()['access-control-request-headers'] ?? 'content-type, authorization',
        },
      });
      return;
    }

    const body =
      method === 'GET' || method === 'HEAD' ? undefined : (pwReq.postDataBuffer() ?? undefined);

    const fetchRequest = new Request(pwReq.url(), {
      method,
      headers: pwReq.headers(),
      body: body ? new Uint8Array(body) : null,
    });

    const mockResponse = await getResponse(activeHandlers, fetchRequest);
    if (!mockResponse) {
      await route.continue();
      return;
    }

    const responseBuffer = Buffer.from(await mockResponse.arrayBuffer());
    const headers: Record<string, string> = {};
    mockResponse.headers.forEach((value, key) => {
      headers[key] = value;
    });
    if (!headers['access-control-allow-origin']) {
      headers['access-control-allow-origin'] = 'http://127.0.0.1:3000';
      headers['access-control-allow-credentials'] = 'true';
    }

    await route.fulfill({
      status: mockResponse.status,
      headers,
      body: responseBuffer,
    });
  });

  return {
    use(...overrideHandlers: Array<RequestHandler>) {
      activeHandlers = [...overrideHandlers, ...activeHandlers];
    },
    resetHandlers() {
      activeHandlers = [...initialHandlers];
    },
  };
}

export const test = testBase.extend<E2EFixtures>({
  mockOptions: [{}, { option: true }],

  mockKit: async ({ mockOptions }, use) => {
    const kit = createAppMockHandlers(mockOptions);
    await use(kit);
  },

  mockState: async ({ mockKit }, use) => {
    await use(mockKit.state);
  },

  network: [
    async ({ context, mockKit, mockOptions }, use) => {
      const apiOrigin = (mockOptions.apiBaseUrl ?? 'http://127.0.0.1:3001').replace(/\/+$/, '');
      const fixture = await attachMswToContext(context, mockKit.handlers, apiOrigin);
      await use(fixture);
      await context.unroute(`${apiOrigin}/**`);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
