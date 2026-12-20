import { describe, expect, test } from 'vite-plus/test';
import { createTurnstileVerifier } from './cloudflare.ts';

describe('Cloudflare free-tier adapters (packages/runtime/cloudflare)', () => {
  test('createTurnstileVerifier posts form-encoded payload and maps verification response', async () => {
    const requests: Array<{ url: string; method: string; body: URLSearchParams }> = [];
    const okVerifier = createTurnstileVerifier({
      secretKey: 'turnstile-secret',
      fetchImpl: async (request) => {
        requests.push({
          url: request.url,
          method: request.method,
          body: new URLSearchParams(await request.text()),
        });
        return Response.json({ success: true, 'error-codes': [] });
      },
    });
    expect(await okVerifier.verify({ token: 'tok', remoteIp: '127.0.0.1' })).toEqual({
      ok: true,
      errorCodes: [],
    });
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe('POST');
    expect(requests[0]?.url).toContain('turnstile');
    expect(requests[0]?.body.get('secret')).toBe('turnstile-secret');
    expect(requests[0]?.body.get('response')).toBe('tok');
    expect(requests[0]?.body.get('remoteip')).toBe('127.0.0.1');

    const failVerifier = createTurnstileVerifier({
      secretKey: 'turnstile-secret',
      fetchImpl: async () => Response.json({ success: false, 'error-codes': ['invalid-input'] }),
    });
    expect(await failVerifier.verify({ token: 'bad' })).toEqual({
      ok: false,
      errorCodes: ['invalid-input'],
    });
  });
});
