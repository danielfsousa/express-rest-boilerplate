import type { Order, StoreBillingSummary, UpgradeStoreResponse } from '@starter/contracts';
import {
  createBooksRepository,
  createSubscriptionsRepository,
  withStoreTransaction,
} from '@starter/db';
import type { Database, DbExecutor } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import Stripe from 'stripe';
import { z } from 'zod';
import { settlePaidOrder } from '../orders/orders.service.ts';

export interface PaymentGateway {
  createOrderCheckoutSession(params: {
    storeSlug: string;
    order: Order;
    webOrigin: string;
  }): Promise<{ sessionId: string; url: string | null }>;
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

export const FREE_PLAN_PUBLISHED_BOOK_LIMIT = 25;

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

function resolvePlan(sub: { plan: string; status: string } | null) {
  if (sub && sub.plan === 'pro' && (sub.status === 'active' || sub.status === 'trialing')) {
    return { plan: 'pro' as const, status: sub.status };
  }
  return { plan: 'free' as const, status: sub?.status ?? 'active' };
}

export async function getStoreBillingSummary(
  db: DbExecutor,
  storeId: string,
  inStoreContext = false,
): Promise<StoreBillingSummary> {
  if (!inStoreContext) {
    return await withStoreTransaction(db, storeId, async (repos) => {
      const [sub, publishedBookCount] = await Promise.all([
        repos.subscriptions.findByStoreId(storeId),
        repos.books.countPublished(),
      ]);
      const { plan, status } = resolvePlan(sub);
      return {
        plan,
        status,
        publishedBookCount,
        bookLimit: plan === 'free' ? FREE_PLAN_PUBLISHED_BOOK_LIMIT : null,
        stripeCustomerId: sub?.stripeCustomerId ?? null,
        stripeSubscriptionId: sub?.stripeSubscriptionId ?? null,
      };
    });
  }

  const subsRepo = createSubscriptionsRepository(db);
  const booksRepo = createBooksRepository(db, storeId, { inStoreContext: true });
  const [sub, publishedBookCount] = await Promise.all([
    subsRepo.findByStoreId(storeId),
    booksRepo.countPublished(),
  ]);
  const { plan, status } = resolvePlan(sub);

  return {
    plan,
    status,
    publishedBookCount,
    bookLimit: plan === 'free' ? FREE_PLAN_PUBLISHED_BOOK_LIMIT : null,
    stripeCustomerId: sub?.stripeCustomerId ?? null,
    stripeSubscriptionId: sub?.stripeSubscriptionId ?? null,
  };
}

export interface AssertCanPublishBookParams {
  db: DbExecutor;
  storeId: string;
  billingEnabled: boolean;
  inStoreContext?: boolean | undefined;
}

function isAssertCanPublishParams(
  value: DbExecutor | AssertCanPublishBookParams,
): value is AssertCanPublishBookParams {
  return 'storeId' in value && 'billingEnabled' in value;
}

export async function assertCanPublishBook(
  dbOrParams: DbExecutor | AssertCanPublishBookParams,
  storeId?: string,
  billingEnabled?: boolean,
): Promise<{ allowed: true } | { allowed: false; error: string }> {
  const params: AssertCanPublishBookParams = isAssertCanPublishParams(dbOrParams)
    ? dbOrParams
    : {
        db: dbOrParams,
        storeId: storeId ?? '',
        billingEnabled: billingEnabled ?? false,
      };

  if (!params.billingEnabled) {
    return { allowed: true };
  }

  const summary = await getStoreBillingSummary(
    params.db,
    params.storeId,
    params.inStoreContext ?? false,
  );
  if (summary.bookLimit !== null && summary.publishedBookCount >= summary.bookLimit) {
    return {
      allowed: false,
      error: `Free plan allows up to ${String(summary.bookLimit)} published books. Upgrade to Pro for unlimited books.`,
    };
  }

  return { allowed: true };
}

export async function upgradeStoreSubscription(params: {
  db: Database;
  stripe?: Stripe | undefined;
  storeId: string;
  storeName: string;
  proPriceId: string;
  webOrigin: string;
  storeSlug: string;
}): Promise<UpgradeStoreResponse> {
  let customerId: string;
  let subscriptionId: string;

  if (params.stripe) {
    const customer = await params.stripe.customers.create({
      name: params.storeName,
      metadata: { storeId: params.storeId },
    });

    const stripeSub = await params.stripe.subscriptions.create({
      customer: customer.id,
      items: [{ price: params.proPriceId }],
    });
    customerId = customer.id;
    subscriptionId = stripeSub.id;
  } else {
    customerId = `cus_fake_${crypto.randomUUID().slice(0, 12)}`;
    subscriptionId = `sub_fake_${crypto.randomUUID().slice(0, 12)}`;
  }

  const subsRepo = createSubscriptionsRepository(params.db);
  await subsRepo.upsertForStore({
    storeId: params.storeId,
    plan: 'pro',
    status: 'active',
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscriptionId,
  });

  return {
    plan: 'pro',
    status: 'active',
    checkoutUrl: `${params.webOrigin}/dashboard/${params.storeSlug}/billing?upgraded=1`,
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

export type WebhookResult =
  | { ok: true; eventType: string }
  | { ok: false; status: 400; error: string };

export async function verifyAndProcessStripeWebhook(params: {
  stripe?: Stripe | undefined;
  webhookSecret: string;
  rawBody: string;
  signature: string | undefined;
  db: Database;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
}): Promise<WebhookResult> {
  if (!params.signature) {
    return { ok: false, status: 400, error: 'Missing stripe-signature header' };
  }

  let eventType: string;
  let storeId: string | undefined;
  let orderId: string | undefined;

  if (params.stripe) {
    let event: Stripe.Event;
    try {
      event = params.stripe.webhooks.constructEvent(
        params.rawBody,
        params.signature,
        params.webhookSecret,
      );
    } catch {
      return { ok: false, status: 400, error: 'Invalid Stripe webhook signature' };
    }
    eventType = event.type;
    if (event.type === 'checkout.session.completed') {
      const sessionObj = event.data.object;
      storeId = sessionObj.metadata?.['storeId'];
      orderId = sessionObj.metadata?.['orderId'];
    }
  } else {
    if (params.signature !== params.webhookSecret) {
      return { ok: false, status: 400, error: 'Invalid fake payment webhook signature' };
    }
    const fakeWebhookSchema = z.object({
      type: z.string().optional(),
      data: z
        .object({
          object: z
            .object({
              metadata: z
                .object({
                  storeId: z.string().optional(),
                  orderId: z.string().optional(),
                })
                .optional(),
            })
            .optional(),
        })
        .optional(),
    });
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(params.rawBody);
    } catch {
      return { ok: false, status: 400, error: 'Invalid webhook JSON payload' };
    }
    const parsed = fakeWebhookSchema.safeParse(rawJson);
    if (!parsed.success) {
      return { ok: false, status: 400, error: 'Invalid webhook JSON payload' };
    }
    eventType = parsed.data.type ?? 'unknown';
    storeId = parsed.data.data?.object?.metadata?.storeId;
    orderId = parsed.data.data?.object?.metadata?.orderId;
  }

  if (eventType === 'checkout.session.completed' && storeId && orderId) {
    await settlePaidOrder({
      db: params.db,
      storeId,
      orderId,
      jobQueue: params.jobQueue,
      realtimeBroker: params.realtimeBroker,
    });
  }

  return { ok: true, eventType };
}
