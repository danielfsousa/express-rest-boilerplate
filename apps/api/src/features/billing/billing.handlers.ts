import { OpenAPIHono } from '@hono/zod-openapi';
import { defineHandler } from 'hono/handler';
import type { AppContainer } from '#/container.ts';
import { formatErrorResponse, toHttpStatus } from '#/errors.ts';
import { createRequireMerchantStoreMiddleware } from '#/middleware/store-context.ts';
import { defineApiRoute } from '#/openapi.ts';
import { getStoreBillingRoute, upgradeStoreBillingRoute } from './billing.routes.ts';
import {
  getStoreBillingSummary,
  upgradeStoreSubscription,
  verifyAndProcessStripeWebhook,
} from './billing.service.ts';

export function createBillingRouter({ db, auth, stripeClient, config }: AppContainer) {
  const requireBillingRead = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { billing: ['read'] },
  });
  const requireBillingManage = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { billing: ['manage'] },
  });

  return new OpenAPIHono().openapiRoutes([
    defineApiRoute({
      route: getStoreBillingRoute,
      middleware: requireBillingRead,
      async handler(c) {
        return await getStoreBillingSummary(db, c.get('store').id);
      },
    }),
    defineApiRoute({
      route: upgradeStoreBillingRoute,
      middleware: requireBillingManage,
      async handler(c) {
        const store = c.get('store');
        return await upgradeStoreSubscription({
          db,
          stripe: stripeClient,
          storeId: store.id,
          storeName: store.name,
          proPriceId: config.stripeProPriceId,
          webOrigin: config.webOrigin,
          storeSlug: store.slug,
        });
      },
    }),
  ]);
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
        return formatErrorResponse({ code: result.code, message: result.message });
      }
      return { received: true, eventType: result.eventType };
    }),
  );
}
