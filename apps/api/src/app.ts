import { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import type { Database } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import { createWebSocketAdapter } from '@starter/runtime';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import type { ObjectStorage } from '@starter/runtime/storage';
import type { DbClient, RuntimeLogger } from '@starter/runtime/types';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { defineMiddleware } from 'hono/handler';
import { secureHeaders } from 'hono/secure-headers';
import type Stripe from 'stripe';
import { createRateLimitMiddleware } from '#/middleware/rate-limit.ts';
import { createTurnstileMiddleware } from '#/middleware/turnstile.ts';
import { createContainer } from './container.ts';
import type { AppContainer, CreateContainerOptions, ServiceProvider } from './container.ts';
import { isHttpError } from './errors.ts';
import { createAdminRouter } from './features/admin/admin.handlers.ts';
import type { AuthInstance } from './features/auth/auth.service.ts';
import {
  createBillingRouter,
  createBillingWebhookRouter,
} from './features/billing/billing.handlers.ts';
import { createBooksRouter } from './features/books/books.handlers.ts';
import { createExportsRouter } from './features/exports/exports.handlers.ts';
import { createHealthRouter } from './features/health/health.handlers.ts';
import { createOrdersRouter } from './features/orders/orders.handlers.ts';
import { registerRealtimeRoute } from './features/realtime/realtime.handlers.ts';
import { createStoresRouter } from './features/stores/stores.handlers.ts';
import { OPENAPI_DOCUMENT_CONFIG, SCALAR_DOCS_CONFIG } from './openapi.ts';

export type CreateAppOptions = CreateContainerOptions;

export type AppType = ReturnType<typeof createAppRoutesType>;

export function createApp(options: CreateAppOptions): OpenAPIHono {
  return createAppFromContainer(createContainer(options));
}

export function createAppFromContainer(
  container: AppContainer,
  extraProviders: ReadonlyArray<ServiceProvider> = [],
): OpenAPIHono {
  const app = new OpenAPIHono();

  registerErrorHandler(app, container.logger);
  registerGlobalMiddleware(app, container);

  const providers: ReadonlyArray<ServiceProvider> = [
    healthProvider,
    authProvider,
    domainRoutesProvider,
    realtimeProvider,
    billingProvider,
    apiDocsProvider,
    ...extraProviders,
  ];

  for (const provider of providers) {
    provider.register(app, container);
  }

  return app;
}

const healthProvider: ServiceProvider = {
  name: 'health',
  register(app, container) {
    app.route('/health', createHealthRouter(container.dbHealth));
  },
};

const authProvider: ServiceProvider = {
  name: 'auth',
  register(app, container) {
    if (!container.auth) {
      return;
    }
    const auth = container.auth;
    app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw));
  },
};

const domainRoutesProvider: ServiceProvider = {
  name: 'domain-routes',
  register(app, container) {
    if (!container.db || !container.auth) {
      return;
    }
    const { db, auth, storage, jobQueue, realtimeBroker, features, config, paymentGateway } =
      container;

    if (features.admin) {
      app.route('/api/v1/admin', createAdminRouter({ db, auth }));
    }

    app.route(
      '/api/v1/stores',
      createStoresRouter({ db, auth, multiTenancyEnabled: features.multiTenancy }),
    );
    app.route(
      '/api/v1/stores/:storeSlug/books',
      createBooksRouter({
        db,
        auth,
        multiTenancyEnabled: features.multiTenancy,
        billingEnabled: features.billing,
        storage,
      }),
    );

    const billingContext = features.billing
      ? { enabled: true, paymentGateway, webOrigin: config.webOrigin }
      : undefined;

    app.route(
      '/api/v1/stores/:storeSlug/orders',
      createOrdersRouter({
        db,
        auth,
        multiTenancyEnabled: features.multiTenancy,
        i18nEnabled: features.i18n,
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
        multiTenancyEnabled: features.multiTenancy,
        storage,
        jobQueue,
      }),
    );
  },
};

const realtimeProvider: ServiceProvider = {
  name: 'realtime',
  register(app, container) {
    if (
      !container.db ||
      !container.auth ||
      !container.features.realtime ||
      !container.realtimeBroker
    ) {
      return;
    }
    const webSocketAdapter = createWebSocketAdapter(app);
    container.onWebSocketAdapter?.(webSocketAdapter);
    registerRealtimeRoute({
      app,
      db: container.db,
      auth: container.auth,
      multiTenancyEnabled: container.features.multiTenancy,
      broker: container.realtimeBroker,
      webSocketAdapter,
    });
  },
};

const billingProvider: ServiceProvider = {
  name: 'billing',
  register(app, container) {
    if (!container.db || !container.auth || !container.features.billing) {
      return;
    }
    app.route(
      '/api/v1/stores/:storeSlug/billing',
      createBillingRouter({
        db: container.db,
        auth: container.auth,
        stripe: container.stripeClient,
        webhookSecret: container.config.stripeWebhookSecret,
        proPriceId: container.config.stripeProPriceId,
        webOrigin: container.config.webOrigin,
        multiTenancyEnabled: container.features.multiTenancy,
        jobQueue: container.jobQueue,
        realtimeBroker: container.realtimeBroker,
      }),
    );
    app.route(
      '/api/v1/webhooks',
      createBillingWebhookRouter({
        db: container.db,
        stripe: container.stripeClient,
        webhookSecret: container.config.stripeWebhookSecret,
        jobQueue: container.jobQueue,
        realtimeBroker: container.realtimeBroker,
      }),
    );
  },
};

const apiDocsProvider: ServiceProvider = {
  name: 'api-docs',
  register(app, container) {
    if (!container.features.apiDocs) {
      return;
    }
    app.doc31('/openapi.json', OPENAPI_DOCUMENT_CONFIG);
    app.get('/docs', Scalar(SCALAR_DOCS_CONFIG));
  },
};

function registerErrorHandler(app: OpenAPIHono, logger: RuntimeLogger): void {
  app.onError((error, c) => {
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    if (isHttpError(error)) {
      const payload = error.code
        ? { error: error.message, code: error.code, requestId }
        : { error: error.message, requestId };
      return c.json(payload, error.status);
    }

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
}

function registerGlobalMiddleware(app: OpenAPIHono, container: AppContainer): void {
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
      origin: [...container.config.trustedOrigins],
      allowHeaders: ['Content-Type', 'Authorization', 'cf-turnstile-response'],
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
    }),
  );

  app.use('*', createRequestLoggerMiddleware(container.logger));

  if (container.features.rateLimit) {
    app.use('/api/auth/*', createRateLimitMiddleware({ windowMs: 60_000, maxRequests: 60 }));
  }

  if (container.config.turnstileSecretKey || container.botVerifier) {
    const turnstile = createTurnstileMiddleware({
      secretKey: container.config.turnstileSecretKey,
      verifier: container.botVerifier,
    });
    app.use('/api/auth/sign-up/*', turnstile);
    app.use('/api/auth/request-password-reset', turnstile);
  }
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
