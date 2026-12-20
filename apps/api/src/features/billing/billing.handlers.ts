import { OpenAPIHono } from '@hono/zod-openapi';
import type { Database } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import { defineHandler } from 'hono/handler';
import type Stripe from 'stripe';
import type { DomainEventBus } from '#/events.ts';
import { createRequireMerchantStoreMiddleware } from '#/middleware/store-context.ts';
import type { MerchantStoreVariables } from '#/middleware/store-context.ts';
import type { AuthInstance } from '../auth/auth.service.ts';
import { getStoreBillingRoute, upgradeStoreBillingRoute } from './billing.routes.ts';
import {
  getStoreBillingSummary,
  upgradeStoreSubscription,
  verifyAndProcessStripeWebhook,
} from './billing.service.ts';

export interface CreateBillingRouterOptions {
  db: Database;
  auth: AuthInstance;
  stripe?: Stripe | undefined;
  webhookSecret: string;
  proPriceId: string;
  webOrigin: string;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}

export function createBillingRouter({
  db,
  auth,
  stripe,
  webhookSecret,
  proPriceId,
  webOrigin,
  jobQueue,
  realtimeBroker,
  events,
}: CreateBillingRouterOptions) {
  const requireStore = createRequireMerchantStoreMiddleware({ db, auth });

  const storeRoutes = new OpenAPIHono<{ Variables: MerchantStoreVariables }>();
  storeRoutes.use('*', requireStore);

  return storeRoutes
    .openapi(getStoreBillingRoute, async (c) => {
      const summary = await getStoreBillingSummary(db, c.get('store').id);
      return c.json(summary, 200);
    })
    .openapi(upgradeStoreBillingRoute, async (c) => {
      const store = c.get('store');
      const result = await upgradeStoreSubscription({
        db,
        stripe,
        storeId: store.id,
        storeName: store.name,
        proPriceId,
        webOrigin,
        storeSlug: store.slug,
        events,
      });
      return c.json(result, 200);
    });
}

export interface CreateBillingWebhookRouterOptions {
  db: Database;
  stripe?: Stripe | undefined;
  webhookSecret: string;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}

export function createBillingWebhookRouter({
  db,
  stripe,
  webhookSecret,
  jobQueue,
  realtimeBroker,
  events,
}: CreateBillingWebhookRouterOptions) {
  return new OpenAPIHono().post(
    '/stripe',
    defineHandler(async (c) => {
      const rawBody = await c.req.text();
      const signature = c.req.header('stripe-signature');
      const result = await verifyAndProcessStripeWebhook({
        stripe,
        webhookSecret,
        rawBody,
        signature,
        db,
        jobQueue,
        realtimeBroker,
        events,
      });
      if (!result.ok) {
        c.status(result.status);
        return { error: result.error };
      }
      return { received: true, eventType: result.eventType };
    }),
  );
}
