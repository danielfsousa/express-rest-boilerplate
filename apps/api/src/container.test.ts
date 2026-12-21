import { createLogger } from '@starter/runtime';
import { describe, expect, it } from 'vite-plus/test';
import { createTestCoreDeps } from '../test/helpers/test-deps.ts';
import { createAppFromContainer } from './app.ts';
import { createContainer } from './container.ts';
import {
  badRequest,
  conflict,
  forbidden,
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
            hono.get('/boom-500', () => {
              throw new Error('Unexpected failure');
            });
          },
        },
      ]);

      const res404 = await app.request('/boom-http');
      expect(res404.status).toBe(404);
      const body404 = await res404.json();
      expect(body404).toMatchObject({ error: 'Book not found', code: 'BOOK_NOT_FOUND' });

      const res500 = await app.request('/boom-500');
      expect(res500.status).toBe(500);
      const body500 = await res500.json();
      expect(body500).toMatchObject({ error: 'Internal server error' });
    } finally {
      await core.close();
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
