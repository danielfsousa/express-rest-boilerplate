import { errorResponseSchema } from '@starter/contracts';
import { createLogger } from '@starter/runtime';
import { HTTPException } from 'hono/http-exception';
import { describe, expect, it } from 'vite-plus/test';
import { z } from 'zod';
import { createTestCoreDeps } from '../test/helpers/test-deps.ts';
import { createAppFromContainer } from './app.ts';
import { createContainer } from './container.ts';
import {
  badRequest,
  conflict,
  forbidden,
  formatErrorResponse,
  formatZodErrorDetails,
  isHttpError,
  notFound,
  paymentRequired,
  serviceUnavailable,
  unauthorized,
} from './errors.ts';
import { createDomainEventBus } from './events.ts';

const noopDbHealth = {
  ping: async () => true,
  close: async () => {},
};

const silentLogger = createLogger({ level: 'silent', format: 'json', otelEnabled: false });

describe('HttpError and app.onError', () => {
  it('identifies branded HttpErrors without instanceof', () => {
    expect(isHttpError(badRequest('Bad input', 'INVALID_INPUT'))).toBe(true);
    expect(isHttpError(unauthorized())).toBe(true);
    expect(isHttpError(paymentRequired('Upgrade required'))).toBe(true);
    expect(isHttpError(forbidden())).toBe(true);
    expect(isHttpError(notFound('Book not found'))).toBe(true);
    expect(isHttpError(conflict('SKU exists'))).toBe(true);
    expect(isHttpError(serviceUnavailable('Storage unavailable'))).toBe(true);
    expect(isHttpError(new Error('plain error'))).toBe(false);
    expect(isHttpError(null)).toBe(false);
  });

  it('serializes thrown HttpError with status and optional code via ServiceProvider', async () => {
    const core = createTestCoreDeps();
    try {
      const container = createContainer({
        dbHealth: noopDbHealth,
        logger: silentLogger,
        db: core.db,
        auth: core.auth,
        storage: core.storage,
        stripeClient: core.stripeClient,
      });
      const app = createAppFromContainer(container, [
        {
          name: 'test-errors',
          register(hono) {
            hono.get('/boom-http', () => {
              throw notFound('Book not found', 'BOOK_NOT_FOUND');
            });
            hono.get('/boom-hono', () => {
              throw new HTTPException(400, { message: 'Malformed JSON body' });
            });
            hono.get('/boom-500', () => {
              throw new Error('Unexpected failure');
            });
          },
        },
      ]);

      const res404 = await app.request('/boom-http');
      expect(res404.status).toBe(404);
      const body404 = errorResponseSchema.parse(await res404.json());
      expect(body404.error).toMatchObject({
        type: 'invalid_request_error',
        code: 'book_not_found',
        message: 'Book not found',
      });
      expect(body404.error.requestId).toBeTruthy();

      const resHono = await app.request('/boom-hono');
      expect(resHono.status).toBe(400);
      const bodyHono = errorResponseSchema.parse(await resHono.json());
      expect(bodyHono.error).toMatchObject({
        type: 'invalid_request_error',
        code: 'bad_request',
        message: 'Malformed JSON body',
      });
      expect(bodyHono.error.requestId).toBeTruthy();

      const resNotFound = await app.request('/api/v1/does-not-exist');
      expect(resNotFound.status).toBe(404);
      const bodyNotFound = errorResponseSchema.parse(await resNotFound.json());
      expect(bodyNotFound.error).toMatchObject({
        type: 'invalid_request_error',
        code: 'route_not_found',
        message: 'Route GET /api/v1/does-not-exist not found',
      });
      expect(bodyNotFound.error.requestId).toBeTruthy();
      expect(resNotFound.headers.get('x-request-id')).toBe(bodyNotFound.error.requestId);

      const res500 = await app.request('/boom-500');
      expect(res500.status).toBe(500);
      const body500 = errorResponseSchema.parse(await res500.json());
      expect(body500.error).toMatchObject({
        type: 'api_error',
        code: 'internal_error',
        message: 'Internal server error',
      });
      expect(body500.error.requestId).toBeTruthy();
      expect(res500.headers.get('x-request-id')).toBe(body500.error.requestId);
    } finally {
      await core.close();
    }
  });

  it('aggregates multiple Zod validation issues into error.details[]', () => {
    const schema = z.object({
      email: z.email(),
      quantity: z.number().int().min(1),
    });
    const parsed = schema.safeParse({ email: 'not-an-email', quantity: 0 });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const payload = formatErrorResponse({
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: formatZodErrorDetails(parsed.error),
      });
      expect(errorResponseSchema.parse(payload).error.details).toEqual([
        expect.objectContaining({ field: 'email', code: 'invalid_format' }),
        expect.objectContaining({ field: 'quantity', code: 'too_small' }),
      ]);
    }
  });
});

describe('DomainEventBus', () => {
  it('delivers typed events in subscription order and supports unsubscribe', async () => {
    const bus = createDomainEventBus();
    const seen: Array<string> = [];

    const off = bus.on('order.placed', (payload) => {
      seen.push(`placed:${payload.orderId}:${payload.totalCents}`);
    });
    bus.on('order.placed', async (payload) => {
      seen.push(`audit:${payload.storeId}`);
    });

    expect(bus.listenerCount('order.placed')).toBe(2);
    await bus.emit('order.placed', {
      storeId: 'store-1',
      orderId: 'ord-1',
      totalCents: 2500,
      currency: 'USD',
    });
    expect(seen).toEqual(['placed:ord-1:2500', 'audit:store-1']);

    off();
    expect(bus.listenerCount('order.placed')).toBe(1);
    await bus.emit('order.placed', {
      storeId: 'store-1',
      orderId: 'ord-2',
      totalCents: 1000,
      currency: 'USD',
    });
    expect(seen).toEqual(['placed:ord-1:2500', 'audit:store-1', 'audit:store-1']);
  });
});
