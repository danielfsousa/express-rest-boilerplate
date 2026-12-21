import { bookSchema, orderSchema } from '@starter/contracts';
import { extractSessionCookie, startTestPostgres } from '@starter/db/test-harness';
import type { TestPostgresHarness } from '@starter/db/test-harness';
import { createLogger } from '@starter/runtime';
import { afterAll, beforeAll, describe, expect, test } from 'vite-plus/test';
import { createMemoryStorage } from '@starter/runtime/storage';
import { createApp } from '../../src/app.ts';
import { createAuth } from '../../src/features/auth/auth.service.ts';
import { createMemoryPaymentGateway } from '../../src/features/billing/billing.service.ts';
import { settlePaidOrder } from '../../src/features/orders/orders.service.ts';
import { createTestStripeClient } from '../helpers/test-deps.ts';

describe('Orders, atomic stock, and RLS integration (apps/api)', () => {
  let pg: TestPostgresHarness;

  beforeAll(async () => {
    pg = await startTestPostgres();
  }, 60_000);

  afterAll(async () => {
    await pg?.stop();
  }, 30_000);

  test('rejects concurrent oversells with 409, restores stock on cancel, and enforces RLS', async () => {
    const logger = createLogger({ level: 'silent' });
    const auth = createAuth({
      db: pg.drizzleHandle.db,
      secret: 'test-secret-with-at-least-32-characters',
      baseURL: 'http://localhost',
      trustedOrigins: ['http://localhost'],
    });
    const app = createApp({
      dbHealth: pg.drizzleHandle,
      logger,
      db: pg.drizzleHandle.db,
      auth,
      storage: createMemoryStorage(),
      stripeClient: createTestStripeClient(),
      paymentGateway: createMemoryPaymentGateway(),
    });

    const signUpA = await app.fetch(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Owner A',
          email: 'ownera@orders.test',
          password: 'Password123!',
        }),
      }),
    );
    const cookieA = extractSessionCookie(signUpA);

    await app.fetch(
      new Request('http://localhost/api/v1/stores', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({ name: 'Store One', slug: 'store-one' }),
      }),
    );

    const createBookRes = await app.fetch(
      new Request('http://localhost/api/v1/stores/store-one/books', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          sku: 'HOT-1',
          title: 'Limited Edition',
          author: 'Ada',
          priceCents: 3000,
          stock: 3,
          published: true,
        }),
      }),
    );
    const book = bookSchema.parse(await createBookRes.json());

    // Fire 5 concurrent checkout requests for 1 unit each when stock = 3
    const attempts = await Promise.all(
      Array.from({ length: 5 }, (_unused, idx) =>
        app.fetch(
          new Request('http://localhost/api/v1/stores/store-one/orders', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              customerEmail: `buyer${String(idx)}@example.com`,
              customerName: `Buyer ${String(idx)}`,
              items: [{ bookId: book.id, quantity: 1 }],
            }),
          }),
        ),
      ),
    );

    const statuses = attempts.map((res) => res.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(3);
    expect(statuses.filter((s) => s === 409)).toHaveLength(2);

    const createdOrders = await Promise.all(
      attempts
        .filter((res) => res.status === 201)
        .map(async (res) => orderSchema.parse(await res.json())),
    );

    const afterOrdersBook = bookSchema.parse(
      await (
        await app.fetch(new Request(`http://localhost/api/v1/stores/store-one/books/${book.id}`))
      ).json(),
    );
    expect(afterOrdersBook.stock).toBe(0);

    const firstOrder = createdOrders[0];
    const secondOrder = createdOrders[1];
    expect(firstOrder).toBeDefined();
    expect(secondOrder).toBeDefined();
    if (!firstOrder || !secondOrder) {
      return;
    }

    const settled = await settlePaidOrder({
      db: pg.drizzleHandle.db,
      storeId: firstOrder.storeId,
      orderId: firstOrder.id,
    });
    expect(settled).toBe(true);

    // Fulfill order 1, then invalid transition fulfilled -> cancelled returns 409
    const fulfillRes = await app.fetch(
      new Request(`http://localhost/api/v1/stores/store-one/orders/${firstOrder.id}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({ status: 'fulfilled' }),
      }),
    );
    expect(fulfillRes.status).toBe(200);

    const invalidCancel = await app.fetch(
      new Request(`http://localhost/api/v1/stores/store-one/orders/${firstOrder.id}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({ status: 'cancelled' }),
      }),
    );
    expect(invalidCancel.status).toBe(409);

    // Cancel order 2 and verify stock is restored from 0 to 1
    const cancelRes = await app.fetch(
      new Request(`http://localhost/api/v1/stores/store-one/orders/${secondOrder.id}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({ status: 'cancelled' }),
      }),
    );
    expect(cancelRes.status).toBe(200);

    const restoredBook = bookSchema.parse(
      await (
        await app.fetch(new Request(`http://localhost/api/v1/stores/store-one/books/${book.id}`))
      ).json(),
    );
    expect(restoredBook.stock).toBe(1);

    // Store B cannot list Store One orders or read Store One order by ID
    const signUpB = await app.fetch(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Owner B',
          email: 'ownerb@orders.test',
          password: 'Password123!',
        }),
      }),
    );
    const cookieB = extractSessionCookie(signUpB);

    await app.fetch(
      new Request('http://localhost/api/v1/stores', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieB },
        body: JSON.stringify({ name: 'Store Two', slug: 'store-two' }),
      }),
    );

    const crossList = await app.fetch(
      new Request('http://localhost/api/v1/stores/store-one/orders', {
        headers: { cookie: cookieB },
      }),
    );
    expect(crossList.status).toBe(403);

    const crossGet = await app.fetch(
      new Request(`http://localhost/api/v1/stores/store-two/orders/${firstOrder.id}`),
    );
    expect(crossGet.status).toBe(404);

    // Concurrent duplicate settlePaidOrder on the same pending_payment order settles exactly once
    const thirdOrder = createdOrders[2];
    expect(thirdOrder).toBeDefined();
    if (!thirdOrder) {
      return;
    }

    const [settleA, settleB] = await Promise.all([
      settlePaidOrder({
        db: pg.drizzleHandle.db,
        storeId: thirdOrder.storeId,
        orderId: thirdOrder.id,
      }),
      settlePaidOrder({
        db: pg.drizzleHandle.db,
        storeId: thirdOrder.storeId,
        orderId: thirdOrder.id,
      }),
    ]);
    expect([settleA, settleB].filter(Boolean)).toHaveLength(1);

    // Concurrent settlePaidOrder vs merchant cancellation obeys StockConservation
    const raceOrderRes = await app.fetch(
      new Request('http://localhost/api/v1/stores/store-one/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customerEmail: 'race@example.com',
          customerName: 'Race Buyer',
          items: [{ bookId: book.id, quantity: 1 }],
        }),
      }),
    );
    expect(raceOrderRes.status).toBe(201);
    const raceOrder = orderSchema.parse(await raceOrderRes.json());

    const [settledRace, cancelRaceRes] = await Promise.all([
      settlePaidOrder({
        db: pg.drizzleHandle.db,
        storeId: raceOrder.storeId,
        orderId: raceOrder.id,
      }),
      app.fetch(
        new Request(`http://localhost/api/v1/stores/store-one/orders/${raceOrder.id}/status`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: cookieA },
          body: JSON.stringify({ status: 'cancelled' }),
        }),
      ),
    ]);

    const finalRaceOrder = orderSchema.parse(
      await (
        await app.fetch(
          new Request(`http://localhost/api/v1/stores/store-one/orders/${raceOrder.id}`),
        )
      ).json(),
    );
    const finalBook = bookSchema.parse(
      await (
        await app.fetch(new Request(`http://localhost/api/v1/stores/store-one/books/${book.id}`))
      ).json(),
    );

    // Either cancel won (stock restored to 1, status cancelled) or settle won (or cancel ran after settle)
    if (finalRaceOrder.status === 'paid') {
      expect(settledRace).toBe(true);
      expect(cancelRaceRes.status).toBe(409);
      expect(finalBook.stock).toBe(0);
    } else {
      expect(finalRaceOrder.status).toBe('cancelled');
      expect(cancelRaceRes.status).toBe(200);
      expect(finalBook.stock).toBe(1);
    }
  });
});
