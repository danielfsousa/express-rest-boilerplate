import { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import type { Database } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import { createWebSocketAdapter } from '@starter/runtime';
import type { BotVerifier } from '@starter/runtime/cloudflare';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import type { ObjectStorage } from '@starter/runtime/storage';
import type { DbClient, RuntimeLogger, WebSocketAdapter } from '@starter/runtime/types';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { defineMiddleware } from 'hono/handler';
import { secureHeaders } from 'hono/secure-headers';
import type Stripe from 'stripe';
import { createRateLimitMiddleware } from '#/middleware/rate-limit.ts';
import { createTurnstileMiddleware } from '#/middleware/turnstile.ts';
import { createAdminRouter } from './features/admin/admin.handlers.ts';
import type { AuthInstance } from './features/auth/auth.service.ts';
import {
  createBillingRouter,
  createBillingWebhookRouter,
} from './features/billing/billing.handlers.ts';
import {
  createMemoryPaymentGateway,
  createStripePaymentGateway,
} from './features/billing/billing.service.ts';
import type { PaymentGateway } from './features/billing/billing.service.ts';
import { createBooksRouter } from './features/books/books.handlers.ts';
import { createExportsRouter } from './features/exports/exports.handlers.ts';
import { createHealthRouter } from './features/health/health.handlers.ts';
import { createOrdersRouter } from './features/orders/orders.handlers.ts';
import { registerRealtimeRoute } from './features/realtime/realtime.handlers.ts';
import { createStoresRouter } from './features/stores/stores.handlers.ts';
import { OPENAPI_DOCUMENT_CONFIG, SCALAR_DOCS_CONFIG } from './openapi.ts';

export interface CreateAppOptions {
  dbHealth: DbClient;
  logger: RuntimeLogger;
  db?: Database;
  auth?: AuthInstance;
  storage?: ObjectStorage;
  jobQueue?: JobQueue | undefined;
  realtimeEnabled?: boolean | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  onWebSocketAdapter?: ((adapter: WebSocketAdapter) => void) | undefined;
  multiTenancyEnabled?: boolean;
  adminEnabled?: boolean;
  i18nEnabled?: boolean;
  billingEnabled?: boolean;
  stripeClient?: Stripe | undefined;
  paymentGateway?: PaymentGateway | undefined;
  stripeWebhookSecret?: string;
  stripeProPriceId?: string;
  webOrigin?: string;
  trustedOrigins?: Array<string>;
  rateLimitEnabled?: boolean;
  turnstileSecretKey?: string | undefined;
  botVerifier?: BotVerifier | undefined;
  apiDocsEnabled?: boolean;
}

export type AppType = ReturnType<typeof createAppRoutesType>;

export function createApp({
  dbHealth,
  logger,
  db,
  auth,
  storage,
  jobQueue,
  realtimeEnabled = false,
  realtimeBroker,
  onWebSocketAdapter,
  multiTenancyEnabled = true,
  adminEnabled = true,
  i18nEnabled = true,
  billingEnabled = false,
  stripeClient,
  paymentGateway,
  stripeWebhookSecret = 'whsec_local_fake_secret',
  stripeProPriceId = 'price_pro_monthly',
  webOrigin = 'http://127.0.0.1:3000',
  trustedOrigins = ['http://127.0.0.1:3000'],
  rateLimitEnabled = false,
  turnstileSecretKey,
  botVerifier,
  apiDocsEnabled = true,
}: CreateAppOptions): OpenAPIHono {
  const app = new OpenAPIHono();

  app.onError((error, c) => {
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    logger.error(
      {
        requestId,
        method: c.req.method,
        path: c.req.path,
        error: error.message,
      },
      'Unhandled API error',
    );
    return c.json({ error: 'Internal server error', requestId }, 500);
  });

  app.use('/api/*', secureHeaders());
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 5 * 1024 * 1024,
      onError: (c) => c.json({ error: 'Payload too large (max 5 MB)' }, 413),
    }),
  );

  app.use(
    '*',
    cors({
      origin: trustedOrigins,
      allowHeaders: ['Content-Type', 'Authorization', 'cf-turnstile-response'],
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
    }),
  );

  app.use('*', createRequestLoggerMiddleware(logger));

  if (rateLimitEnabled) {
    app.use('/api/auth/*', createRateLimitMiddleware({ windowMs: 60_000, maxRequests: 60 }));
  }

  if (turnstileSecretKey || botVerifier) {
    const turnstile = createTurnstileMiddleware({
      secretKey: turnstileSecretKey,
      verifier: botVerifier,
    });
    app.use('/api/auth/sign-up/*', turnstile);
    app.use('/api/auth/request-password-reset', turnstile);
  }

  app.route('/health', createHealthRouter(dbHealth));

  if (auth) {
    app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw));
  }

  if (db && auth) {
    if (adminEnabled) {
      app.route('/api/v1/admin', createAdminRouter({ db, auth }));
    }
    app.route('/api/v1/stores', createStoresRouter({ db, auth, multiTenancyEnabled }));
    app.route(
      '/api/v1/stores/:storeSlug/books',
      createBooksRouter({
        db,
        auth,
        multiTenancyEnabled,
        billingEnabled,
        storage,
      }),
    );

    const resolvedGateway =
      paymentGateway ??
      (stripeClient ? createStripePaymentGateway(stripeClient) : createMemoryPaymentGateway());
    const billingContext = billingEnabled
      ? { enabled: true, paymentGateway: resolvedGateway, webOrigin }
      : undefined;

    app.route(
      '/api/v1/stores/:storeSlug/orders',
      createOrdersRouter({
        db,
        auth,
        multiTenancyEnabled,
        i18nEnabled,
        billing: billingContext,
        jobQueue,
        realtimeBroker,
      }),
    );

    app.route(
      '/api/v1/stores/:storeSlug/exports',
      createExportsRouter({
        db,
        auth,
        multiTenancyEnabled,
        storage,
        jobQueue,
      }),
    );

    if (realtimeEnabled && realtimeBroker) {
      const webSocketAdapter = createWebSocketAdapter(app);
      onWebSocketAdapter?.(webSocketAdapter);
      registerRealtimeRoute({
        app,
        db,
        auth,
        multiTenancyEnabled,
        broker: realtimeBroker,
        webSocketAdapter,
      });
    }

    if (billingEnabled) {
      app.route(
        '/api/v1/stores/:storeSlug/billing',
        createBillingRouter({
          db,
          auth,
          stripe: stripeClient,
          webhookSecret: stripeWebhookSecret,
          proPriceId: stripeProPriceId,
          webOrigin,
          multiTenancyEnabled,
          jobQueue,
          realtimeBroker,
        }),
      );
      app.route(
        '/api/v1/webhooks',
        createBillingWebhookRouter({
          db,
          stripe: stripeClient,
          webhookSecret: stripeWebhookSecret,
          jobQueue,
          realtimeBroker,
        }),
      );
    }
  }

  if (apiDocsEnabled) {
    app.doc31('/openapi.json', OPENAPI_DOCUMENT_CONFIG);
    app.get('/docs', Scalar(SCALAR_DOCS_CONFIG));
  }

  return app;
}

function createAppRoutesType(options: {
  dbHealth: DbClient;
  db: Database;
  auth: AuthInstance;
  stripe?: Stripe | undefined;
  storage?: ObjectStorage | undefined;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  multiTenancyEnabled: boolean;
  billingEnabled: boolean;
  i18nEnabled: boolean;
  stripeWebhookSecret: string;
  stripeProPriceId: string;
  webOrigin: string;
}) {
  return new OpenAPIHono()
    .route('/health', createHealthRouter(options.dbHealth))
    .route('/api/v1/admin', createAdminRouter({ db: options.db, auth: options.auth }))
    .route(
      '/api/v1/stores',
      createStoresRouter({
        db: options.db,
        auth: options.auth,
        multiTenancyEnabled: options.multiTenancyEnabled,
      }),
    )
    .route(
      '/api/v1/stores/:storeSlug/books',
      createBooksRouter({
        db: options.db,
        auth: options.auth,
        multiTenancyEnabled: options.multiTenancyEnabled,
        billingEnabled: options.billingEnabled,
        storage: options.storage,
      }),
    )
    .route(
      '/api/v1/stores/:storeSlug/orders',
      createOrdersRouter({
        db: options.db,
        auth: options.auth,
        multiTenancyEnabled: options.multiTenancyEnabled,
        i18nEnabled: options.i18nEnabled,
        jobQueue: options.jobQueue,
        realtimeBroker: options.realtimeBroker,
      }),
    )
    .route(
      '/api/v1/stores/:storeSlug/exports',
      createExportsRouter({
        db: options.db,
        auth: options.auth,
        multiTenancyEnabled: options.multiTenancyEnabled,
        storage: options.storage,
        jobQueue: options.jobQueue,
      }),
    )
    .route(
      '/api/v1/stores/:storeSlug/billing',
      createBillingRouter({
        db: options.db,
        auth: options.auth,
        stripe: options.stripe,
        webhookSecret: options.stripeWebhookSecret,
        proPriceId: options.stripeProPriceId,
        webOrigin: options.webOrigin,
        multiTenancyEnabled: options.multiTenancyEnabled,
        jobQueue: options.jobQueue,
        realtimeBroker: options.realtimeBroker,
      }),
    )
    .route(
      '/api/v1/webhooks',
      createBillingWebhookRouter({
        db: options.db,
        stripe: options.stripe,
        webhookSecret: options.stripeWebhookSecret,
        jobQueue: options.jobQueue,
        realtimeBroker: options.realtimeBroker,
      }),
    );
}

void createAppRoutesType;

function createRequestLoggerMiddleware(logger: RuntimeLogger) {
  return defineMiddleware(async (c, next) => {
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const start = Date.now();
    await next();
    c.header('x-request-id', requestId);
    logger.info(
      {
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Date.now() - start,
      },
      'HTTP request completed',
    );
  });
}
