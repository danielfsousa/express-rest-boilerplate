import { Hono } from 'hono';
import { describe, expect, test } from 'vite-plus/test';
import { createRateLimitMiddleware } from './rate-limit.ts';
import { createTurnstileMiddleware } from './turnstile.ts';

describe('API security middleware', () => {
  test('rate limiter allows requests up to maxRequests then returns 429', async () => {
    const app = new Hono();
    app.use('/test', createRateLimitMiddleware({ windowMs: 10_000, maxRequests: 2 }));
    app.get('/test', (c) => c.json({ ok: true }));

    const first = await app.request('/test', { headers: { 'x-forwarded-for': '10.0.0.1' } });
    expect(first.status).toBe(200);
    expect(first.headers.get('x-ratelimit-remaining')).toBe('1');

    const second = await app.request('/test', { headers: { 'x-forwarded-for': '10.0.0.1' } });
    expect(second.status).toBe(200);
    expect(second.headers.get('x-ratelimit-remaining')).toBe('0');

    const third = await app.request('/test', { headers: { 'x-forwarded-for': '10.0.0.1' } });
    expect(third.status).toBe(429);
    expect(third.headers.get('retry-after')).toBeTruthy();
  });

  test('turnstile middleware rejects missing or invalid tokens when verifier is active', async () => {
    const app = new Hono();
    app.use(
      '/protected',
      createTurnstileMiddleware({
        verifier: {
          verify: async ({ token }) => ({
            ok: token === 'valid-token',
            errorCodes: token === 'valid-token' ? [] : ['invalid-input-response'],
          }),
        },
      }),
    );
    app.post('/protected', (c) => c.json({ ok: true }));

    const missing = await app.request('/protected', { method: 'POST' });
    expect(missing.status).toBe(403);

    const invalid = await app.request('/protected', {
      method: 'POST',
      headers: { 'cf-turnstile-response': 'bad-token' },
    });
    expect(invalid.status).toBe(403);

    const valid = await app.request('/protected', {
      method: 'POST',
      headers: { 'cf-turnstile-response': 'valid-token' },
    });
    expect(valid.status).toBe(200);
  });

  test('turnstile middleware passes through when unconfigured', async () => {
    const app = new Hono();
    app.use('/open', createTurnstileMiddleware({}));
    app.post('/open', (c) => c.json({ ok: true }));

    const res = await app.request('/open', { method: 'POST' });
    expect(res.status).toBe(200);
  });
});
