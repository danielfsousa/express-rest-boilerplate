import { createTurnstileVerifier } from '@starter/runtime/cloudflare';
import type { BotVerifier } from '@starter/runtime/cloudflare';
import { defineMiddleware } from 'hono/handler';
import { formatErrorResponse } from '../errors.ts';

export interface TurnstileMiddlewareOptions {
  secretKey?: string | undefined;
  verifier?: BotVerifier | undefined;
  headerName?: string | undefined;
}

/** Verifies Cloudflare Turnstile tokens when configured; no-ops in local dev when unset. */
export function createTurnstileMiddleware({
  secretKey,
  verifier,
  headerName = 'cf-turnstile-response',
}: TurnstileMiddlewareOptions) {
  const activeVerifier =
    verifier ??
    (secretKey && secretKey.trim().length > 0 ? createTurnstileVerifier({ secretKey }) : null);

  return defineMiddleware(async (c, next) => {
    if (!activeVerifier) {
      await next();
      return;
    }

    const token = c.req.header(headerName) ?? '';
    if (!token) {
      return c.json(
        formatErrorResponse({
          code: 'FORBIDDEN',
          message: 'Bot verification token is required',
        }),
        403,
      );
    }

    const remoteIp =
      c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
    const result = await activeVerifier.verify({ token, remoteIp });
    if (!result.ok) {
      return c.json(
        formatErrorResponse({
          code: 'FORBIDDEN',
          message: 'Bot verification failed',
        }),
        403,
      );
    }

    await next();
  });
}
