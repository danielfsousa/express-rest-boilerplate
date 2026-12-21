import { defineMiddleware } from 'hono/handler';
import { formatErrorResponse } from '../errors.ts';

export interface RateLimitOptions {
  windowMs?: number | undefined;
  maxRequests?: number | undefined;
  keyPrefix?: string | undefined;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

/** In-memory sliding-window rate limiter middleware for auth and public write routes. */
export function createRateLimitMiddleware({
  windowMs = 60_000,
  maxRequests = 60,
  keyPrefix = 'rl',
}: RateLimitOptions = {}) {
  const buckets = new Map<string, RateBucket>();

  return defineMiddleware(async (c, next) => {
    const now = Date.now();
    const clientIp =
      c.req.header('cf-connecting-ip') ??
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
      'local';
    const key = `${keyPrefix}:${clientIp}`;

    const existing = buckets.get(key);
    const bucket: RateBucket =
      existing && existing.resetAt > now ? existing : { count: 0, resetAt: now + windowMs };

    bucket.count += 1;
    buckets.set(key, bucket);

    const remaining = Math.max(0, maxRequests - bucket.count);
    c.header('X-RateLimit-Limit', String(maxRequests));
    c.header('X-RateLimit-Remaining', String(remaining));
    c.header('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      c.header('Retry-After', String(retryAfterSeconds));
      return c.json(
        formatErrorResponse({
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
        }),
        429,
      );
    }

    if (buckets.size > 10_000) {
      pruneExpiredBuckets(buckets, now);
    }

    await next();
  });
}

function pruneExpiredBuckets(buckets: Map<string, RateBucket>, now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}
