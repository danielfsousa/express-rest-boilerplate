import { assert, choice, expect, host, test } from '@anomaly/tear/mbt';
import type { Choice } from '@anomaly/tear/mbt';
import { Hono } from 'hono';
import { createRateLimitMiddleware } from '../../src/middleware/rate-limit.ts';

type ClientIp = '10.0.0.1' | '10.0.0.2';
type RateLimitAction = { op: 'request'; ip: ClientIp };

interface RateLimitReply {
  ip: ClientIp;
  status: number;
  remaining: number;
  hasRetryAfter: boolean;
}

interface RateLimitSnap {
  maxRequests: number;
}

interface IpStats {
  sent: number;
  allowed: number;
  rejected: number;
}

interface ModelState {
  stats: { '10.0.0.1': IpStats; '10.0.0.2': IpStats };
}

const MAX_REQUESTS = 3;

const apiHost = host<Hono, RateLimitAction, RateLimitReply, RateLimitSnap>({
  open: () => {
    const app = new Hono();
    app.use('/ping', createRateLimitMiddleware({ windowMs: 60_000, maxRequests: MAX_REQUESTS }));
    app.get('/ping', (c) => c.json({ ok: true }));
    return app;
  },
  act: async (app, action) => {
    const res = await app.request('/ping', {
      headers: { 'x-forwarded-for': action.ip },
    });
    return {
      ip: action.ip,
      status: res.status,
      remaining: Number(res.headers.get('x-ratelimit-remaining') ?? '-1'),
      hasRetryAfter: res.headers.get('retry-after') !== null,
    };
  },
  observe: () => ({ maxRequests: MAX_REQUESTS }),
});

export default test<RateLimitAction, ModelState, { api: typeof apiHost }>({
  id: 'rate-limit-isolation',
  maxSteps: 12,
  concurrency: 2,
  hosts: { api: apiHost },
  state: () => ({
    stats: {
      '10.0.0.1': { sent: 0, allowed: 0, rejected: 0 },
      '10.0.0.2': { sent: 0, allowed: 0, rejected: 0 },
    },
  }),
  choices(): Array<Choice<RateLimitAction>> {
    return [
      choice<RateLimitAction>({ op: 'request', ip: '10.0.0.1' }),
      choice<RateLimitAction>({ op: 'request', ip: '10.0.0.2' }),
    ];
  },
  act(w, action) {
    w.state.stats[action.ip].sent += 1;
    w.hosts.api.send(action);
  },
  reply(w, _sent, rawReply) {
    if (!isRateLimitReply(rawReply)) {
      throw new Error(`Unexpected rate-limit reply: ${JSON.stringify(rawReply)}`);
    }
    const entry = w.state.stats[rawReply.ip];
    if (rawReply.status === 200) {
      entry.allowed += 1;
      assert(rawReply.remaining >= 0, 'remaining-non-negative', 'remaining must be >= 0');
    } else {
      expect(rawReply.status, 'rejected-status-429').toEqual(429);
      expect(rawReply.remaining, 'remaining-zero-on-429').toEqual(0);
      expect(rawReply.hasRetryAfter, 'retry-after-present').toEqual(true);
      entry.rejected += 1;
    }
  },
  check(w) {
    for (const ip of ['10.0.0.1', '10.0.0.2'] as const) {
      const entry = w.state.stats[ip];
      expect(entry.allowed, `allowed-capped-${ip}`).toEqual(Math.min(entry.sent, MAX_REQUESTS));
      expect(entry.allowed + entry.rejected, `total-accounted-${ip}`).toEqual(entry.sent);
    }
  },
});

function isRateLimitReply(value: unknown): value is RateLimitReply {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ip' in value &&
    (value.ip === '10.0.0.1' || value.ip === '10.0.0.2') &&
    'status' in value &&
    typeof value.status === 'number' &&
    'remaining' in value &&
    typeof value.remaining === 'number' &&
    'hasRetryAfter' in value &&
    typeof value.hasRetryAfter === 'boolean'
  );
}
