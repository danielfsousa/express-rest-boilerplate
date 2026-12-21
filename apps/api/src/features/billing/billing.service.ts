import { parseSubscriptionStatus } from '@starter/contracts';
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
import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';
import type { DomainEventBus } from '#/events.ts';
import { settlePaidOrder } from '../orders/orders.service.ts';
import {
  FREE_PLAN_PUBLISHED_BOOK_LIMIT,
  buildStoreBillingSummary,
  checkPublishBookLimit,
} from './billing.domain.ts';
import { createSubscriptionCheckoutSession } from './billing.gateway.ts';

export {
  createMemoryPaymentGateway,
  createOrderCheckoutSession,
  createStripeClient,
  createStripePaymentGateway,
  createSubscriptionCheckoutSession,
} from './billing.gateway.ts';
export type {
  CreateStripeClientOptions,
  CreateSubscriptionCheckoutParams,
  PaymentGateway,
  SubscriptionCheckoutResult,
} from './billing.gateway.ts';
export { FREE_PLAN_PUBLISHED_BOOK_LIMIT };

export interface AssertCanPublishBookParams {
  db: DbExecutor;
  storeId: string;
  inStoreContext?: boolean | undefined;
}

export type WebhookResult = DomainResult<{ eventType: string }, 'VALIDATION_ERROR'>;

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
      return buildStoreBillingSummary(sub, publishedBookCount);
    });
  }

  const subsRepo = createSubscriptionsRepository(db);
  const booksRepo = createBooksRepository(db, storeId, { inStoreContext: true });
  const [sub, publishedBookCount] = await Promise.all([
    subsRepo.findByStoreId(storeId),
    booksRepo.countPublished(),
  ]);
  return buildStoreBillingSummary(sub, publishedBookCount);
}

export async function assertCanPublishBook(
  params: AssertCanPublishBookParams,
): Promise<DomainResult<{ allowed: true }, 'PLAN_LIMIT_EXCEEDED'>> {
  const summary = await getStoreBillingSummary(
    params.db,
    params.storeId,
    params.inStoreContext ?? false,
  );
  return checkPublishBookLimit(summary);
}

export async function upgradeStoreSubscription(params: {
  db: Database;
  stripe: Stripe;
  storeId: string;
  storeName: string;
  proPriceId?: string | undefined;
  webOrigin: string;
  storeSlug: string;
}): Promise<UpgradeStoreResponse> {
  const subsRepo = createSubscriptionsRepository(params.db);
  const existing = await subsRepo.findByStoreId(params.storeId);

  const checkout = await createSubscriptionCheckoutSession({
    stripe: params.stripe,
    storeId: params.storeId,
    storeName: params.storeName,
    storeSlug: params.storeSlug,
    existingCustomerId: existing?.stripeCustomerId ?? undefined,
    proPriceId: params.proPriceId,
    webOrigin: params.webOrigin,
  });

  await subsRepo.upsertForStore({
    storeId: params.storeId,
    plan: 'pro',
    status: 'incomplete',
    stripeCustomerId: checkout.customerId,
    stripeSubscriptionId: existing?.stripeSubscriptionId ?? undefined,
  });

  return {
    plan: 'free',
    status: 'incomplete',
    checkoutUrl: checkout.url,
  };
}

export async function verifyAndProcessStripeWebhook(params: {
  stripe: Stripe;
  webhookSecret: string;
  rawBody: string;
  signature: string | undefined;
  db: Database;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}): Promise<WebhookResult> {
  if (!params.signature) {
    return fail('VALIDATION_ERROR', 'Missing stripe-signature header');
  }

  let event: Stripe.Event;
  try {
    event = params.stripe.webhooks.constructEvent(
      params.rawBody,
      params.signature,
      params.webhookSecret,
    );
  } catch {
    return fail('VALIDATION_ERROR', 'Invalid Stripe webhook signature');
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      await handleCheckoutSessionCompleted({
        session: event.data.object,
        db: params.db,
        jobQueue: params.jobQueue,
        realtimeBroker: params.realtimeBroker,
        events: params.events,
      });
      break;
    }
    case 'customer.subscription.updated': {
      await handleSubscriptionUpdated({
        subscription: event.data.object,
        db: params.db,
        events: params.events,
      });
      break;
    }
    case 'customer.subscription.deleted': {
      await handleSubscriptionDeleted({
        subscription: event.data.object,
        db: params.db,
        events: params.events,
      });
      break;
    }
    default:
      break;
  }

  return { ok: true, eventType: event.type };
}

async function handleCheckoutSessionCompleted(params: {
  session: Stripe.Checkout.Session;
  db: Database;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}): Promise<void> {
  const storeId = params.session.metadata?.['storeId'];
  const orderId = params.session.metadata?.['orderId'];
  const checkoutType = params.session.metadata?.['type'];

  if (storeId && orderId) {
    await settlePaidOrder({
      db: params.db,
      storeId,
      orderId,
      jobQueue: params.jobQueue,
      realtimeBroker: params.realtimeBroker,
      events: params.events,
    });
    return;
  }

  if (storeId && (checkoutType === 'store_upgrade' || params.session.mode === 'subscription')) {
    const customerId = resolveStripeObjectId(params.session.customer);
    const subscriptionId = resolveStripeObjectId(params.session.subscription);

    await createSubscriptionsRepository(params.db).upsertForStore({
      storeId,
      plan: 'pro',
      status: 'active',
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscriptionId,
    });

    if (params.events) {
      await params.events.emit('store.plan_changed', {
        storeId,
        plan: 'pro',
        status: 'active',
      });
    }
  }
}

async function handleSubscriptionUpdated(params: {
  subscription: Stripe.Subscription;
  db: Database;
  events?: DomainEventBus | undefined;
}): Promise<void> {
  const storeId = params.subscription.metadata?.['storeId'];
  if (!storeId) {
    return;
  }

  const status = parseSubscriptionStatus(params.subscription.status);
  const plan = status === 'canceled' ? 'free' : 'pro';
  const customerId = resolveStripeObjectId(params.subscription.customer);

  await createSubscriptionsRepository(params.db).upsertForStore({
    storeId,
    plan,
    status,
    stripeCustomerId: customerId,
    stripeSubscriptionId: params.subscription.id,
  });

  if (params.events) {
    await params.events.emit('store.plan_changed', {
      storeId,
      plan,
      status,
    });
  }
}

async function handleSubscriptionDeleted(params: {
  subscription: Stripe.Subscription;
  db: Database;
  events?: DomainEventBus | undefined;
}): Promise<void> {
  const storeId = params.subscription.metadata?.['storeId'];
  if (!storeId) {
    return;
  }

  const customerId = resolveStripeObjectId(params.subscription.customer);

  await createSubscriptionsRepository(params.db).upsertForStore({
    storeId,
    plan: 'free',
    status: 'canceled',
    stripeCustomerId: customerId,
    stripeSubscriptionId: params.subscription.id,
  });

  if (params.events) {
    await params.events.emit('store.plan_changed', {
      storeId,
      plan: 'free',
      status: 'canceled',
    });
  }
}

function resolveStripeObjectId(
  value: string | { id: string } | null | undefined,
): string | undefined {
  if (!value) {
    return undefined;
  }
  return typeof value === 'string' ? value : value.id;
}
