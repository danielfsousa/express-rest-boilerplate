import {
  bookSchema,
  orderSchema,
  storeBillingSummarySchema,
  storeSchema,
  upgradeStoreResponseSchema,
} from '@starter/contracts';
import { extractSessionCookie, startTestPostgres } from '@starter/db/test-harness';
import type { TestPostgresHarness } from '@starter/db/test-harness';
import { createLogger } from '@starter/runtime';
import { createMemoryStorage } from '@starter/runtime/storage';
import { createEmulator } from 'emulate';
import Stripe from 'stripe';
import { afterAll, beforeAll, describe, expect, test } from 'vite-plus/test';
import { createApp } from '../../src/app.ts';
import { createAuth } from '../../src/features/auth/auth.service.ts';
import { createStripeClient } from '../../src/features/billing/billing.service.ts';

describe('Stripe billing, subscriptions, and emulate integration (apps/api)', () => {
  let pg: TestPostgresHarness;
  let stripeEmulator: { close: () => Promise<void> };
  let stripePort: number;

  beforeAll(async () => {
    const [pgHarness, emulator] = await Promise.all([
      startTestPostgres(),
      createEmulator({ service: 'stripe', port: 0, hostname: '127.0.0.1' }),
    ]);
    pg = pgHarness;
    stripeEmulator = emulator;
    stripePort = Number.parseInt(new URL(emulator.url).port, 10);
  }, 60_000);

  afterAll(async () => {
    await Promise.all([pg?.stop(), stripeEmulator?.close()]);
  }, 30_000);

  test('enforces 25-book cap on free plan, upgrades via Stripe Checkout + webhook, settles orders, and handles cancellation', async () => {
    const webhookSecret = 'whsec_test_billing_secret';
    const stripeClient = createStripeClient({
      secretKey: 'sk_test_emulate',
      host: '127.0.0.1',
      port: stripePort,
      protocol: 'http',
    });

    const proProduct = await stripeClient.products.create({ name: 'Starter Pro Plan' });
    const proPrice = await stripeClient.prices.create({
      product: proProduct.id,
      unit_amount: 2900,
      currency: 'usd',
      recurring: { interval: 'month' },
    });

    const logger = createLogger({ level: 'silent' });
    const auth = createAuth({
      db: pg.drizzleHandle.db,
      secret: 'test-secret-with-at-least-32-characters',
      baseURL: 'http://localhost',
      trustedOrigins: ['http://localhost'],
      stripeClient,
      stripeWebhookSecret: webhookSecret,
      proPriceId: proPrice.id,
    });

    const app = createApp({
      dbHealth: pg.drizzleHandle,
      logger,
      db: pg.drizzleHandle.db,
      auth,
      storage: createMemoryStorage(),
      stripeClient,
      stripeWebhookSecret: webhookSecret,
      stripeProPriceId: proPrice.id,
      webOrigin: 'http://localhost',
    });

    const signUp = await app.fetch(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Billing Owner',
          email: 'billing@test.dev',
          password: 'Password123!',
        }),
      }),
    );
    const cookie = extractSessionCookie(signUp);

    const storeRes = await app.fetch(
      new Request('http://localhost/api/v1/stores', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ name: 'Pro Books', slug: 'pro-books' }),
      }),
    );
    expect(storeRes.status).toBe(201);
    const store = storeSchema.parse(await storeRes.json());

    let firstBookId = '';
    for (let i = 1; i <= 25; i += 1) {
      const res = await app.fetch(
        new Request('http://localhost/api/v1/stores/pro-books/books', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie },
          body: JSON.stringify({
            sku: `CAP-${String(i)}`,
            title: `Book ${String(i)}`,
            author: 'Author',
            priceCents: 1200,
            stock: 5,
            published: true,
          }),
        }),
      );
      expect(res.status).toBe(201);
      if (i === 1) {
        firstBookId = bookSchema.parse(await res.json()).id;
      }
    }

    // 26th published book is blocked on free plan
    const blocked26 = await app.fetch(
      new Request('http://localhost/api/v1/stores/pro-books/books', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          sku: 'CAP-26',
          title: 'Book 26',
          author: 'Author',
          priceCents: 1200,
          stock: 5,
          published: true,
        }),
      }),
    );
    expect(blocked26.status).toBe(402);

    // Upgrade initiates a real Stripe Checkout session (still free until webhook confirms)
    const upgradeRes = await app.fetch(
      new Request('http://localhost/api/v1/stores/pro-books/billing/upgrade', {
        method: 'POST',
        headers: { cookie },
      }),
    );
    expect(upgradeRes.status).toBe(200);
    const upgradePayload = upgradeStoreResponseSchema.parse(await upgradeRes.json());
    expect(upgradePayload.plan).toBe('free');
    expect(upgradePayload.status).toBe('incomplete');
    expect(upgradePayload.checkoutUrl).toContain('/checkout/cs_');

    // Signed Stripe checkout.session.completed webhook activates Pro
    const upgradeWebhookPayload = JSON.stringify({
      id: 'evt_test_upgrade_1',
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_upgrade_1',
          mode: 'subscription',
          customer: 'cus_test_pro_1',
          subscription: 'sub_test_pro_1',
          metadata: {
            type: 'store_upgrade',
            storeId: store.id,
            plan: 'pro',
          },
        },
      },
    });
    const upgradeSig = Stripe.webhooks.generateTestHeaderString({
      payload: upgradeWebhookPayload,
      secret: webhookSecret,
    });
    const upgradeWebhookRes = await app.fetch(
      new Request('http://localhost/api/v1/webhooks/stripe', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': upgradeSig,
        },
        body: upgradeWebhookPayload,
      }),
    );
    expect(upgradeWebhookRes.status).toBe(200);

    const summaryRes = await app.fetch(
      new Request('http://localhost/api/v1/stores/pro-books/billing', {
        headers: { cookie },
      }),
    );
    expect(summaryRes.status).toBe(200);
    const summary = storeBillingSummarySchema.parse(await summaryRes.json());
    expect(summary.plan).toBe('pro');
    expect(summary.status).toBe('active');
    expect(summary.bookLimit).toBeNull();
    expect(summary.stripeSubscriptionId).toBe('sub_test_pro_1');

    // 26th published book now succeeds
    const allowed26 = await app.fetch(
      new Request('http://localhost/api/v1/stores/pro-books/books', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          sku: 'CAP-26',
          title: 'Book 26',
          author: 'Author',
          priceCents: 1200,
          stock: 5,
          published: true,
        }),
      }),
    );
    expect(allowed26.status).toBe(201);

    // Order starts pending_payment with Stripe Checkout URL
    const orderRes = await app.fetch(
      new Request('http://localhost/api/v1/stores/pro-books/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customerEmail: 'customer@billing.test',
          customerName: 'Stripe Buyer',
          items: [{ bookId: firstBookId, quantity: 1 }],
        }),
      }),
    );
    expect(orderRes.status).toBe(201);
    const createdOrder = orderSchema.parse(await orderRes.json());
    expect(createdOrder.status).toBe('pending_payment');
    expect(createdOrder.stripeCheckoutSessionId).toBeTruthy();

    // Invalid signature returns 400
    const badWebhook = await app.fetch(
      new Request('http://localhost/api/v1/webhooks/stripe', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': 't=123,v1=bad',
        },
        body: JSON.stringify({ type: 'checkout.session.completed' }),
      }),
    );
    expect(badWebhook.status).toBe(400);

    // Validly signed checkout.session.completed webhook transitions order to paid
    const payload = JSON.stringify({
      id: 'evt_test_1',
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: createdOrder.stripeCheckoutSessionId,
          metadata: {
            storeId: createdOrder.storeId,
            orderId: createdOrder.id,
          },
        },
      },
    });
    const validSig = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    const goodWebhook = await app.fetch(
      new Request('http://localhost/api/v1/webhooks/stripe', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': validSig,
        },
        body: payload,
      }),
    );
    expect(goodWebhook.status).toBe(200);

    const fetchedOrder = orderSchema.parse(
      await (
        await app.fetch(
          new Request(`http://localhost/api/v1/stores/pro-books/orders/${createdOrder.id}`),
        )
      ).json(),
    );
    expect(fetchedOrder.status).toBe('paid');

    // Subscription deletion webhook downgrades store back to free
    const cancelPayload = JSON.stringify({
      id: 'evt_test_cancel_1',
      object: 'event',
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: 'sub_test_pro_1',
          customer: 'cus_test_pro_1',
          status: 'canceled',
          metadata: { storeId: store.id },
        },
      },
    });
    const cancelSig = Stripe.webhooks.generateTestHeaderString({
      payload: cancelPayload,
      secret: webhookSecret,
    });
    const cancelRes = await app.fetch(
      new Request('http://localhost/api/v1/webhooks/stripe', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': cancelSig,
        },
        body: cancelPayload,
      }),
    );
    expect(cancelRes.status).toBe(200);

    const downgraded = storeBillingSummarySchema.parse(
      await (
        await app.fetch(
          new Request('http://localhost/api/v1/stores/pro-books/billing', {
            headers: { cookie },
          }),
        )
      ).json(),
    );
    expect(downgraded.plan).toBe('free');
    expect(downgraded.status).toBe('canceled');
    expect(downgraded.bookLimit).toBe(25);
  });
});
