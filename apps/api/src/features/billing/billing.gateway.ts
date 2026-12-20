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

export function createStripeClient(options: CreateStripeClientOptions): Stripe {
  if (options.host) {
    return new Stripe(options.secretKey, {
      host: options.host,
      port: options.port ?? 443,
      protocol: options.protocol ?? 'https',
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
