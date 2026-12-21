import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import { defineHandler } from 'hono/handler';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
import { createRequireMerchantStoreMiddleware } from '#/middleware/store-context.ts';
import type { MerchantStoreVariables } from '#/middleware/store-context.ts';
import { getStoreBillingRoute, upgradeStoreBillingRoute } from './billing.routes.ts';
import {
  getStoreBillingSummary,
  upgradeStoreSubscription,
  verifyAndProcessStripeWebhook,
} from './billing.service.ts';

type MerchantEnv = { Variables: MerchantStoreVariables };

export function createBillingRouter({ db, auth, stripeClient, config }: AppContainer) {
  const storeRoutes = new OpenAPIHono<MerchantEnv>();
  storeRoutes.get(
    '/',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { billing: ['read'] } }),
  );
  storeRoutes.post(
    '/upgrade',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { billing: ['manage'] } }),
  );

  const routes = [
    defineOpenAPIRoute<typeof getStoreBillingRoute, MerchantEnv, true>({
      route: getStoreBillingRoute,
      handler: async (c) => {
        const summary = await getStoreBillingSummary(db, c.get('store').id);
        return c.json(summary, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof upgradeStoreBillingRoute, MerchantEnv, true>({
      route: upgradeStoreBillingRoute,
      handler: async (c) => {
        const store = c.get('store');
        const result = await upgradeStoreSubscription({
          db,
          stripe: stripeClient,
          storeId: store.id,
          storeName: store.name,
          proPriceId: config.stripeProPriceId,
          webOrigin: config.webOrigin,
          storeSlug: store.slug,
        });
        return c.json(result, 200);
      },
      addRoute: true,
    }),
  ] as const;

  return storeRoutes.openapiRoutes(routes);
}

export function createBillingWebhookRouter({
  db,
  stripeClient,
  config,
  jobQueue,
  realtimeBroker,
  events,
}: AppContainer) {
  return new OpenAPIHono().post(
    '/stripe',
    defineHandler(async (c) => {
      const rawBody = await c.req.text();
      const signature = c.req.header('stripe-signature');
      const result = await verifyAndProcessStripeWebhook({
        stripe: stripeClient,
        webhookSecret: config.stripeWebhookSecret,
        rawBody,
        signature,
        db,
        jobQueue,
        realtimeBroker,
        events,
      });
      if (!result.ok) {
        c.status(toHttpStatus(result.code));
        return { error: result.message };
      }
      return { received: true, eventType: result.eventType };
    }),
  );
}
