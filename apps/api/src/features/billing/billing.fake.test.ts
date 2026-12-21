import { createDb } from '@starter/db';
import { describe, expect, test } from 'vite-plus/test';
import { createMemoryPaymentGateway, verifyAndProcessStripeWebhook } from './billing.service.ts';

describe('Fake / in-memory payment backend', () => {
  test('createMemoryPaymentGateway returns deterministic local checkout redirect URL', async () => {
    const gateway = createMemoryPaymentGateway();
    const session = await gateway.createOrderCheckoutSession({
      storeSlug: 'acme-books',
      webOrigin: 'http://localhost',
      order: {
        id: 'ord-123',
        storeId: 'store-1',
        customerId: 'cust-1',
        customerName: 'Ada',
        customerEmail: 'ada@example.com',
        status: 'pending_payment',
        totalCents: 2999,
        currency: 'USD',
        stripeCheckoutSessionId: null,
        checkoutUrl: null,
        items: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    expect(session.sessionId).toMatch(/^cs_mem_/);
    expect(session.url).toBe('http://localhost/s/acme-books/orders/ord-123?paid=1');
  });

  test('verifyAndProcessStripeWebhook rejects missing signature, bad signature, and malformed JSON in fake mode', async () => {
    const handle = createDb('postgres://unused:unused@localhost/unused');
    const fakeDb = handle.db;

    const missing = await verifyAndProcessStripeWebhook({
      webhookSecret: 'whsec_test',
      rawBody: '{}',
      signature: undefined,
      db: fakeDb,
    });
    expect(missing).toEqual({
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Missing stripe-signature header',
    });

    const badSig = await verifyAndProcessStripeWebhook({
      webhookSecret: 'whsec_test',
      rawBody: '{}',
      signature: 'wrong',
      db: fakeDb,
    });
    expect(badSig).toEqual({
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Invalid fake payment webhook signature',
    });

    const badJson = await verifyAndProcessStripeWebhook({
      webhookSecret: 'whsec_test',
      rawBody: '{not-json',
      signature: 'whsec_test',
      db: fakeDb,
    });
    expect(badJson).toEqual({
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Invalid webhook JSON payload',
    });

    const ignoredEvent = await verifyAndProcessStripeWebhook({
      webhookSecret: 'whsec_test',
      rawBody: JSON.stringify({ type: 'payment_intent.created' }),
      signature: 'whsec_test',
      db: fakeDb,
    });
    expect(ignoredEvent).toEqual({ ok: true, eventType: 'payment_intent.created' });
    await handle.close();
  });
});
