import type { StoreBillingSummary, UpgradeStoreResponse } from '@starter/contracts';
import {
  createBooksRepository,
  createSubscriptionsRepository,
  withStoreTransaction,
} from '@starter/db';
import type { Database, DbExecutor } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import type Stripe from 'stripe';
import { z } from 'zod';
import type { DomainEventBus } from '#/events.ts';
import { settlePaidOrder } from '../orders/orders.service.ts';

export {
  createMemoryPaymentGateway,
  createOrderCheckoutSession,
  createStripeClient,
  createStripePaymentGateway,
} from './billing.gateway.ts';
export type { CreateStripeClientOptions, PaymentGateway } from './billing.gateway.ts';

export const FREE_PLAN_PUBLISHED_BOOK_LIMIT = 25;

export interface AssertCanPublishBookParams {
  db: DbExecutor;
  storeId: string;
  inStoreContext?: boolean | undefined;
}

export type WebhookResult =
  | { ok: true; eventType: string }
  | { ok: false; status: 400; error: string };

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
      return toBillingSummary(sub, publishedBookCount);
    });
  }

  const subsRepo = createSubscriptionsRepository(db);
  const booksRepo = createBooksRepository(db, storeId, { inStoreContext: true });
  const [sub, publishedBookCount] = await Promise.all([
    subsRepo.findByStoreId(storeId),
    booksRepo.countPublished(),
  ]);
  return toBillingSummary(sub, publishedBookCount);
}

export async function assertCanPublishBook(
  params: AssertCanPublishBookParams,
): Promise<{ allowed: true } | { allowed: false; error: string }> {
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
  events?: DomainEventBus | undefined;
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

  await createSubscriptionsRepository(params.db).upsertForStore({
    storeId: params.storeId,
    plan: 'pro',
    status: 'active',
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscriptionId,
  });

  if (params.events) {
    await params.events.emit('store.plan_changed', {
      storeId: params.storeId,
      plan: 'pro',
      status: 'active',
    });
  }

  return {
    plan: 'pro',
    status: 'active',
    checkoutUrl: `${params.webOrigin}/dashboard/${params.storeSlug}/billing?upgraded=1`,
  };
}

export async function verifyAndProcessStripeWebhook(params: {
  stripe?: Stripe | undefined;
  webhookSecret: string;
  rawBody: string;
  signature: string | undefined;
  db: Database;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}): Promise<WebhookResult> {
  if (!params.signature) {
    return { ok: false, status: 400, error: 'Missing stripe-signature header' };
  }

  const parsed = parseWebhookEvent({
    stripe: params.stripe,
    webhookSecret: params.webhookSecret,
    rawBody: params.rawBody,
    signature: params.signature,
  });
  if (!parsed.ok) {
    return parsed;
  }

  if (parsed.eventType === 'checkout.session.completed' && parsed.storeId && parsed.orderId) {
    await settlePaidOrder({
      db: params.db,
      storeId: parsed.storeId,
      orderId: parsed.orderId,
      jobQueue: params.jobQueue,
      realtimeBroker: params.realtimeBroker,
      events: params.events,
    });
  }

  return { ok: true, eventType: parsed.eventType };
}

function resolvePlan(sub: { plan: string; status: string } | undefined) {
  if (sub && sub.plan === 'pro' && (sub.status === 'active' || sub.status === 'trialing')) {
    return { plan: 'pro' as const, status: sub.status };
  }
  return { plan: 'free' as const, status: sub?.status ?? 'active' };
}

function toBillingSummary(
  sub:
    | {
        plan: string;
        status: string;
        stripeCustomerId: string | null;
        stripeSubscriptionId: string | null;
      }
    | undefined,
  publishedBookCount: number,
): StoreBillingSummary {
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

function parseWebhookEvent(params: {
  stripe?: Stripe | undefined;
  webhookSecret: string;
  rawBody: string;
  signature: string;
}):
  | { ok: true; eventType: string; storeId?: string | undefined; orderId?: string | undefined }
  | { ok: false; status: 400; error: string } {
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
    if (event.type === 'checkout.session.completed') {
      const sessionObj = event.data.object;
      return {
        ok: true,
        eventType: event.type,
        storeId: sessionObj.metadata?.['storeId'],
        orderId: sessionObj.metadata?.['orderId'],
      };
    }
    return { ok: true, eventType: event.type };
  }

  if (params.signature !== params.webhookSecret) {
    return { ok: false, status: 400, error: 'Invalid fake payment webhook signature' };
  }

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

  return {
    ok: true,
    eventType: parsed.data.type ?? 'unknown',
    storeId: parsed.data.data?.object?.metadata?.storeId,
    orderId: parsed.data.data?.object?.metadata?.orderId,
  };
}
