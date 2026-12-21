import { createDb } from '@starter/db';
import Stripe from 'stripe';
import { describe, expect, test } from 'vite-plus/test';
import {
  createMemoryPaymentGateway,
  createStripeClient,
  verifyAndProcessStripeWebhook,
} from './billing.service.ts';

describe('Stripe client and webhook signature verification', () => {
  test('createMemoryPaymentGateway test double returns deterministic local checkout URL', async () => {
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

  test('verifyAndProcessStripeWebhook enforces real Stripe HMAC signatures', async () => {
    const handle = createDb('postgres://unused:unused@localhost/unused');
    const stripe = createStripeClient({ secretKey: 'sk_test_webhook_unit' });
    const webhookSecret = 'whsec_test_real_hmac_secret';

    const missing = await verifyAndProcessStripeWebhook({
      stripe,
      webhookSecret,
      rawBody: '{}',
      signature: undefined,
      db: handle.db,
    });
    expect(missing).toEqual({
      ok: false,
      code: 'VALIDATION_ERROR',
      errorCode: 'stripe_signature_missing',
      message: 'Missing stripe-signature header',
      details: [],
    });

    const badSig = await verifyAndProcessStripeWebhook({
      stripe,
      webhookSecret,
      rawBody: '{}',
      signature: 't=123,v1=invalid',
      db: handle.db,
    });
    expect(badSig).toEqual({
      ok: false,
      code: 'VALIDATION_ERROR',
      errorCode: 'stripe_signature_invalid',
      message: 'Invalid Stripe webhook signature',
      details: [],
    });

    const payload = JSON.stringify({
      id: 'evt_unit_1',
      object: 'event',
      type: 'payment_intent.created',
      data: { object: {} },
    });
    const validSig = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    const ignoredEvent = await verifyAndProcessStripeWebhook({
      stripe,
      webhookSecret,
      rawBody: payload,
      signature: validSig,
      db: handle.db,
    });
    expect(ignoredEvent).toEqual({ ok: true, eventType: 'payment_intent.created' });
    await handle.close();
  });
});
