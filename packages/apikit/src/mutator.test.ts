import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vite-plus/test';
import { configureApiClient, customFetch } from './mutator.ts';

const BASE_URL = 'http://apikit.test';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  configureApiClient({ getBaseUrl: () => BASE_URL });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
  configureApiClient({ getBaseUrl: () => '' });
});

describe('packages/apikit customFetch mutator', () => {
  test('prefixes relative URLs with configured baseUrl and parses JSON responses', async () => {
    server.use(http.get(`${BASE_URL}/api/v1/ping`, () => HttpResponse.json({ ok: true })));

    const result = await customFetch<{ ok: boolean }>('/api/v1/ping');
    expect(result).toEqual({ ok: true });
  });

  test('returns undefined on 204 No Content responses', async () => {
    server.use(
      http.delete(`${BASE_URL}/api/v1/items/1`, () => new HttpResponse(null, { status: 204 })),
    );

    const result = await customFetch<undefined>('/api/v1/items/1', { method: 'DELETE' });
    expect(result).toBeUndefined();
  });

  test('parses Stripe-style error envelopes into typed ApiError instances', async () => {
    server.use(
      http.get(`${BASE_URL}/api/v1/stores/missing`, () =>
        HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'store_not_found',
              message: 'Store "missing" not found',
              details: [{ field: 'storeSlug', code: 'store_not_found', message: 'Not found' }],
              requestId: 'req-123',
            },
          },
          { status: 404 },
        ),
      ),
    );

    await expect(customFetch('/api/v1/stores/missing')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      type: 'invalid_request_error',
      code: 'store_not_found',
      message: 'Store "missing" not found',
      requestId: 'req-123',
      details: [{ field: 'storeSlug', code: 'store_not_found', message: 'Not found' }],
    });
  });

  test('falls back cleanly on non-JSON error responses and rejects invalid JSON on 200', async () => {
    server.use(
      http.get(
        `${BASE_URL}/api/v1/upstream-down`,
        () => new HttpResponse('Bad Gateway', { status: 502, statusText: 'Bad Gateway' }),
      ),
      http.get(
        `${BASE_URL}/api/v1/corrupt-json`,
        () => new HttpResponse('{not-json', { status: 200 }),
      ),
    );

    await expect(customFetch('/api/v1/upstream-down')).rejects.toMatchObject({
      status: 502,
      code: 'REQUEST_FAILED',
      message: 'Bad Gateway',
    });

    await expect(customFetch('/api/v1/corrupt-json')).rejects.toMatchObject({
      status: 200,
      code: 'INVALID_RESPONSE',
    });
  });
});
