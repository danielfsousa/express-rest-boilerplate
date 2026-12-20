import type { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import { createWebSocketAdapter } from '@starter/runtime';
import type { AppContainer } from './container.ts';
import { createAdminRouter } from './features/admin/admin.handlers.ts';
import {
  getAdminOverviewRoute,
  updateAdminStorePlanRoute,
  updateAdminUserRoute,
} from './features/admin/admin.routes.ts';
import {
  createBillingRouter,
  createBillingWebhookRouter,
} from './features/billing/billing.handlers.ts';
import {
  getStoreBillingRoute,
  upgradeStoreBillingRoute,
} from './features/billing/billing.routes.ts';
import { createBooksRouter } from './features/books/books.handlers.ts';
import {
  createBookRoute,
  deleteBookRoute,
  getBookRoute,
  listBooksRoute,
  updateBookRoute,
  uploadBookCoverRoute,
} from './features/books/books.routes.ts';
import { createExportsRouter } from './features/exports/exports.handlers.ts';
import {
  createBooksExportRoute,
  getExportRoute,
  listExportsRoute,
} from './features/exports/exports.routes.ts';
import { createHealthRouter } from './features/health/health.handlers.ts';
import { healthLiveRoute, healthReadyRoute } from './features/health/health.routes.ts';
import { createOrdersRouter } from './features/orders/orders.handlers.ts';
import {
  createOrderRoute,
  getOrderRoute,
  listOrdersRoute,
  updateOrderStatusRoute,
} from './features/orders/orders.routes.ts';
import { registerRealtimeRoute } from './features/realtime/realtime.handlers.ts';
import { createStoresRouter } from './features/stores/stores.handlers.ts';
import {
  createStoreRoute,
  getStoreRoute,
  listStoresRoute,
  updateStoreRoute,
} from './features/stores/stores.routes.ts';
import { OPENAPI_DOCUMENT_CONFIG, SCALAR_DOCS_CONFIG } from './openapi.ts';

/**
 * Canonical OpenAPI route table — single source of truth for both human/agent
 * navigation and `apps/api/scripts/export-openapi.ts`.
 */
export const OPENAPI_ROUTE_GROUPS = [
  {
    prefix: '/health',
    routes: [healthLiveRoute, healthReadyRoute],
  },
  {
    prefix: '/api/v1/admin',
    routes: [getAdminOverviewRoute, updateAdminStorePlanRoute, updateAdminUserRoute],
  },
  {
    prefix: '/api/v1/stores',
    routes: [listStoresRoute, createStoreRoute, getStoreRoute, updateStoreRoute],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/books',
    routes: [
      listBooksRoute,
      createBookRoute,
      getBookRoute,
      updateBookRoute,
      deleteBookRoute,
      uploadBookCoverRoute,
    ],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/orders',
    routes: [createOrderRoute, listOrdersRoute, getOrderRoute, updateOrderStatusRoute],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/exports',
    routes: [createBooksExportRoute, listExportsRoute, getExportRoute],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/billing',
    routes: [getStoreBillingRoute, upgradeStoreBillingRoute],
  },
] as const;

/**
 * Non-OpenAPI endpoints mounted by the API (auth handler, webhooks, WebSockets, docs).
 */
export const AUXILIARY_ROUTES = [
  { method: 'GET|POST', path: '/api/auth/*', description: 'Better Auth endpoints' },
  {
    method: 'GET',
    path: '/api/v1/stores/:storeSlug/books/:bookId/cover',
    description: 'Book cover binary stream',
  },
  { method: 'POST', path: '/api/v1/webhooks/stripe', description: 'Stripe / fake payment webhook' },
  { method: 'WS', path: '/api/v1/ws', description: 'Realtime order & store WebSocket channel' },
  { method: 'GET', path: '/openapi.json', description: 'OpenAPI 3.1 JSON document' },
  { method: 'GET', path: '/docs', description: 'Scalar interactive API reference' },
] as const;

/**
 * Mounts every HTTP, webhook, WebSocket, and docs route on the Hono app.
 * Reads top-to-bottom like Laravel's `routes/api.php`.
 */
export function registerApiRoutes(app: OpenAPIHono, container: AppContainer): void {
  // Health probes
  app.route('/health', createHealthRouter(container.dbHealth));

  // Authentication (Better Auth)
  if (container.auth) {
    const auth = container.auth;
    app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw));
  }

  // Domain & billing routes (require DB + Auth)
  if (container.db && container.auth) {
    const {
      db,
      auth,
      storage,
      jobQueue,
      realtimeBroker,
      stripeClient,
      paymentGateway,
      events,
      config,
    } = container;

    app.route('/api/v1/admin', createAdminRouter({ db, auth }));
    app.route('/api/v1/stores', createStoresRouter({ db, auth }));
    app.route('/api/v1/stores/:storeSlug/books', createBooksRouter({ db, auth, storage }));
    app.route(
      '/api/v1/stores/:storeSlug/orders',
      createOrdersRouter({
        db,
        auth,
        billing: { paymentGateway, webOrigin: config.webOrigin },
        jobQueue,
        realtimeBroker,
        events,
      }),
    );
    app.route(
      '/api/v1/stores/:storeSlug/exports',
      createExportsRouter({ db, auth, storage, jobQueue }),
    );
    app.route(
      '/api/v1/stores/:storeSlug/billing',
      createBillingRouter({
        db,
        auth,
        stripe: stripeClient,
        webhookSecret: config.stripeWebhookSecret,
        proPriceId: config.stripeProPriceId,
        webOrigin: config.webOrigin,
        jobQueue,
        realtimeBroker,
        events,
      }),
    );
    app.route(
      '/api/v1/webhooks',
      createBillingWebhookRouter({
        db,
        stripe: stripeClient,
        webhookSecret: config.stripeWebhookSecret,
        jobQueue,
        realtimeBroker,
        events,
      }),
    );

    const webSocketAdapter = createWebSocketAdapter(app);
    container.onWebSocketAdapter?.(webSocketAdapter);
    registerRealtimeRoute({
      app,
      db,
      auth,
      broker: realtimeBroker,
      webSocketAdapter,
    });
  }

  // OpenAPI 3.1 & Scalar interactive docs
  if (container.features.apiDocs) {
    app.doc31('/openapi.json', OPENAPI_DOCUMENT_CONFIG);
    app.get('/docs', Scalar(SCALAR_DOCS_CONFIG));
  }
}
