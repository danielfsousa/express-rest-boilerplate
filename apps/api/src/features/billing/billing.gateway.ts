import type { Order } from '@starter/contracts';
import Stripe from 'stripe';

export interface PaymentGateway {
  createOrderCheckoutSession(params: {
    storeSlug: string;
    order: Order;
    webOrigin: string;
  }): Promise<{ sessionId: string; url: string | null }>;
}

export interface CreateStripeClientOptions {
  secretKey: string;
  host?: string | undefined;
  port?: number | undefined;
  protocol?: 'http' | 'https' | undefined;
}

export interface CreateSubscriptionCheckoutParams {
  stripe: Stripe;
  storeId: string;
  storeName: string;
  storeSlug: string;
  existingCustomerId?: string | undefined;
  proPriceId?: string | undefined;
  webOrigin: string;
}

export interface SubscriptionCheckoutResult {
  customerId: string;
  sessionId: string;
  url: string | null;
}

export function createStripeClient(options: CreateStripeClientOptions): Stripe {
  const host = options.host?.trim();
  if (host) {
    const protocol = options.protocol ?? 'https';
    const defaultPort = protocol === 'http' ? 80 : 443;
    return new Stripe(options.secretKey, {
      host,
      port: options.port && options.port > 0 ? options.port : defaultPort,
      protocol,
    });
  }
  return new Stripe(options.secretKey);
}

export function createStripePaymentGateway(stripe: Stripe): PaymentGateway {
  return {
    createOrderCheckoutSession: (params) =>
      createOrderCheckoutSession({
        stripe,
        ...params,
      }),
  };
}

/**
 * In-memory test double for unit and non-billing integration tests that do not
 * spin up the Stripe emulator. Never used by the production API entrypoint.
 */
export function createMemoryPaymentGateway(): PaymentGateway {
  return {
    async createOrderCheckoutSession({ storeSlug, order, webOrigin }) {
      const sessionId = `cs_mem_${crypto.randomUUID().slice(0, 8)}`;
      return {
        sessionId,
        url: `${webOrigin}/s/${encodeURIComponent(storeSlug)}/orders/${encodeURIComponent(order.id)}?paid=1`,
      };
    },
  };
}

export async function createOrderCheckoutSession(params: {
  stripe: Stripe;
  storeSlug: string;
  order: Order;
  webOrigin: string;
}): Promise<{ sessionId: string; url: string | null }> {
  const lineItems = await Promise.all(
    params.order.items.map(async (item) => {
      const product = await params.stripe.products.create({
        name: item.title,
      });
      const price = await params.stripe.prices.create({
        product: product.id,
        unit_amount: item.unitPriceCents,
        currency: params.order.currency.toLowerCase(),
      });
      return {
        price: price.id,
        quantity: item.quantity,
      };
    }),
  );

  const session = await params.stripe.checkout.sessions.create({
    mode: 'payment',
    success_url: `${params.webOrigin}/s/${params.storeSlug}/orders/${params.order.id}?paid=1`,
    cancel_url: `${params.webOrigin}/s/${params.storeSlug}/orders/${params.order.id}?cancelled=1`,
    metadata: {
      storeId: params.order.storeId,
      orderId: params.order.id,
    },
    line_items: lineItems,
  });

  return {
    sessionId: session.id,
    url: session.url,
  };
}

export async function createSubscriptionCheckoutSession(
  params: CreateSubscriptionCheckoutParams,
): Promise<SubscriptionCheckoutResult> {
  const customerId =
    params.existingCustomerId ??
    (
      await params.stripe.customers.create({
        name: params.storeName,
        metadata: { storeId: params.storeId },
      })
    ).id;

  const priceId = await resolveProPriceId(params.stripe, params.proPriceId);

  const session = await params.stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${params.webOrigin}/dashboard/${params.storeSlug}/billing?upgraded=1`,
    cancel_url: `${params.webOrigin}/dashboard/${params.storeSlug}/billing?cancelled=1`,
    metadata: {
      type: 'store_upgrade',
      storeId: params.storeId,
      plan: 'pro',
    },
    subscription_data: {
      metadata: {
        storeId: params.storeId,
        plan: 'pro',
      },
    },
  });

  return {
    customerId,
    sessionId: session.id,
    url: session.url,
  };
}

async function resolveProPriceId(stripe: Stripe, configuredPriceId?: string): Promise<string> {
  const trimmed = configuredPriceId?.trim();
  if (trimmed) {
    return trimmed;
  }

  const product = await stripe.products.create({
    name: 'Starter Pro Plan',
  });
  const price = await stripe.prices.create({
    product: product.id,
    unit_amount: 2900,
    currency: 'usd',
    recurring: { interval: 'month' },
  });
  return price.id;
}
