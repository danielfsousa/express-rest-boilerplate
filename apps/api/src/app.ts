import { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import { createWebSocketAdapter } from '@starter/runtime';
import { captureServerException } from '@starter/runtime/sentry';
import type { RuntimeLogger } from '@starter/runtime/types';
import type { ApiErrorType } from '@starter/contracts';
import type { Env } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { defineMiddleware } from 'hono/handler';
import { secureHeaders } from 'hono/secure-headers';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { createRateLimitMiddleware } from '#/middleware/rate-limit.ts';
import { createTurnstileMiddleware } from '#/middleware/turnstile.ts';
import { createContainer } from './container.ts';
import type { AppContainer, CreateContainerOptions, ServiceProvider } from './container.ts';
import {
  formatErrorResponse,
  isDomainError,
  isHttpError,
  toHttpStatus,
  validationDefaultHook,
} from './errors.ts';
import { registerDomainEventListeners } from './events.listeners.ts';
import { registerRealtimeRoute } from './features/realtime/realtime.handlers.ts';
import { OPENAPI_DOCUMENT_CONFIG, SCALAR_DOCS_CONFIG } from './openapi.ts';
import { registerRoutes } from './routes.ts';

export type CreateAppOptions = CreateContainerOptions;

export function createApp(options: CreateAppOptions): OpenAPIHono {
  return createAppFromContainer(createContainer(options));
}

export function createAppFromContainer(
  container: AppContainer,
  extraProviders: ReadonlyArray<ServiceProvider> = [],
): OpenAPIHono {
  const app = new OpenAPIHono<Env>({ defaultHook: validationDefaultHook });

  registerErrorHandler(app, container.logger);
  registerGlobalMiddleware(app, container);
  registerDomainEventListeners({
    events: container.events,
    realtimeBroker: container.realtimeBroker,
  });

  const providers: ReadonlyArray<ServiceProvider> = [
    routesProvider,
    realtimeProvider,
    apiDocsProvider,
    ...extraProviders,
  ];

  for (const provider of providers) {
    provider.register(app, container);
  }

  return app;
}

const routesProvider: ServiceProvider = {
  name: 'routes',
  register: registerRoutes,
};

const realtimeProvider: ServiceProvider = {
  name: 'realtime',
  register(app, container) {
    const webSocketAdapter = createWebSocketAdapter(app);
    container.onWebSocketAdapter?.(webSocketAdapter);
    registerRealtimeRoute({
      app,
      db: container.db,
      auth: container.auth,
      broker: container.realtimeBroker,
      webSocketAdapter,
    });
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
  app.notFound((c) => {
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    c.header('x-request-id', requestId);
    return c.json(
      formatErrorResponse({
        type: 'invalid_request_error',
        code: 'route_not_found',
        message: `Route ${c.req.method} ${c.req.path} not found`,
        requestId,
      }),
      404,
    );
  });

  app.onError((error, c) => {
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    c.header('x-request-id', requestId);

    if (isDomainError(error)) {
      return c.json(
        formatErrorResponse({ code: error.code, message: error.message, requestId }),
        toHttpStatus(error.code),
      );
    }
    if (isHttpError(error)) {
      return c.json(
        formatErrorResponse({
          code: error.code ?? 'http_error',
          message: error.message,
          requestId,
        }),
        error.status,
      );
    }
    if (isHonoHttpException(error) && error.status < 500) {
      return c.json(
        formatErrorResponse({
          type: errorTypeForStatus(error.status),
          code: errorCodeForStatus(error.status),
          message: error.message || 'Request failed',
          requestId,
        }),
        error.status,
      );
    }

    captureServerException(error, {
      requestId,
      method: c.req.method,
      path: c.req.path,
    });
    logger.error(
      {
        requestId,
        method: c.req.method,
        path: c.req.path,
        error: error.message,
      },
      'Unhandled API error',
    );
    return c.json(
      formatErrorResponse({
        type: 'api_error',
        code: 'internal_error',
        message: 'Internal server error',
        requestId,
      }),
      500,
    );
  });
}

function isHonoHttpException(
  value: unknown,
): value is { status: ContentfulStatusCode; message: string; getResponse: () => Response } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'number' &&
    'getResponse' in value &&
    typeof value.getResponse === 'function'
  );
}

function errorTypeForStatus(status: number): ApiErrorType {
  if (status === 401) {
    return 'authentication_error';
  }
  if (status === 403) {
    return 'authorization_error';
  }
  if (status === 402) {
    return 'billing_error';
  }
  if (status === 429) {
    return 'rate_limit_error';
  }
  return status >= 500 ? 'api_error' : 'invalid_request_error';
}

function errorCodeForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthorized';
    case 402:
      return 'payment_required';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 413:
      return 'payload_too_large';
    case 429:
      return 'rate_limited';
    default:
      return 'http_error';
  }
}

function registerGlobalMiddleware(app: OpenAPIHono, container: AppContainer): void {
  app.use('/api/*', secureHeaders());
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 5 * 1024 * 1024,
      onError: (c) =>
        c.json(
          formatErrorResponse({
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Payload too large (max 5 MB)',
          }),
          413,
        ),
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

function createRequestLoggerMiddleware(logger: RuntimeLogger) {
  return defineMiddleware(async (c, next) => {
    const incomingRequestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const start = Date.now();
    await next();
    const requestId = c.res.headers.get('x-request-id') ?? incomingRequestId;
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
