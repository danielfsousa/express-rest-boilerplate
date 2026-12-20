import 'varlock/auto-load';
import { ENV } from 'varlock/env';
import { createDb } from '@starter/db';
import { createMailer } from '@starter/email';
import {
  createInlineJobQueue,
  createPgBossJobQueue,
  registerDefaultJobHandlers,
} from '@starter/jobs';
import { createLogger, createServer, onShutdown } from '@starter/runtime';
import {
  createMemoryRealtimeBroker,
  createPostgresRealtimeBroker,
} from '@starter/runtime/realtime';
import { createS3Storage } from '@starter/runtime/storage';
import {
  captureServerException,
  flushServerSentry,
  initServerSentry,
} from '@starter/runtime/sentry';
import { initTelemetry } from '@starter/runtime/telemetry';
import type { WebSocketAdapter } from '@starter/runtime/types';
import { createApp } from './app.ts';
import { createAuth } from './features/auth/auth.service.ts';
import { createStripeClient } from './features/billing/billing.service.ts';

async function main(): Promise<void> {
  const telemetry = initTelemetry({
    serviceName: ENV.OTEL_SERVICE_NAME,
    enabled: ENV.OTEL_ENABLED,
    endpoint: ENV.OTEL_EXPORTER_OTLP_ENDPOINT,
    headers: ENV.OTEL_EXPORTER_OTLP_HEADERS,
  });
  const logger = createLogger({
    level: ENV.LOG_LEVEL,
    format: ENV.LOG_FORMAT,
    otelEnabled: ENV.OTEL_ENABLED,
  });
  const sentry = initServerSentry({
    dsn: ENV.SENTRY_DSN,
    environment: ENV.SENTRY_ENVIRONMENT,
    serviceName: ENV.OTEL_SERVICE_NAME,
    tracesSampleRate: ENV.SENTRY_TRACES_SAMPLE_RATE,
    logger,
  });
  const drizzleHandle = createDb(ENV.DATABASE_URL);

  const mailer = createMailer({
    provider: ENV.EMAIL_PROVIDER,
    fromEmail: ENV.BIRD_FROM_EMAIL,
    apiKey: ENV.EMAIL_PROVIDER === 'resend' ? ENV.RESEND_API_KEY : ENV.BIRD_API_KEY,
    apiBaseUrl: ENV.BIRD_API_BASE_URL,
  });

  const stripeClient =
    ENV.PAYMENT_MODE === 'emulate'
      ? createStripeClient({
          secretKey: ENV.STRIPE_SECRET_KEY,
          host: ENV.STRIPE_API_HOST,
          port: ENV.STRIPE_API_PORT,
          protocol: ENV.STRIPE_API_PROTOCOL,
        })
      : undefined;

  const trustedOrigins = [ENV.WEB_ORIGIN, ENV.BETTER_AUTH_URL];
  const auth = createAuth({
    db: drizzleHandle.db,
    secret: ENV.BETTER_AUTH_SECRET,
    baseURL: ENV.BETTER_AUTH_URL,
    trustedOrigins,
    mailer,
    stripeClient,
    stripeWebhookSecret: ENV.STRIPE_WEBHOOK_SECRET,
    proPriceId: ENV.STRIPE_PRO_PRICE_ID,
    socialProviders: {
      github:
        ENV.GITHUB_CLIENT_ID && ENV.GITHUB_CLIENT_SECRET
          ? { clientId: ENV.GITHUB_CLIENT_ID, clientSecret: ENV.GITHUB_CLIENT_SECRET }
          : undefined,
      google:
        ENV.GOOGLE_CLIENT_ID && ENV.GOOGLE_CLIENT_SECRET
          ? { clientId: ENV.GOOGLE_CLIENT_ID, clientSecret: ENV.GOOGLE_CLIENT_SECRET }
          : undefined,
    },
  });

  const storage = createS3Storage({
    endpoint: ENV.S3_ENDPOINT,
    region: ENV.S3_REGION,
    accessKeyId: ENV.S3_ACCESS_KEY_ID,
    secretAccessKey: ENV.S3_SECRET_ACCESS_KEY,
    bucket: ENV.S3_BUCKET,
  });

  const jobQueue = ENV.FEATURE_JOBS_ENABLED
    ? createPgBossJobQueue({
        connectionString: ENV.DATABASE_DIRECT_URL ?? ENV.DATABASE_URL,
        schema: 'pgboss',
        retryLimit: 3,
        retryDelay: 30,
        retryBackoff: true,
      })
    : createInlineJobQueue();

  await jobQueue.start();
  if (!ENV.FEATURE_JOBS_ENABLED || ENV.WORKER_INLINE) {
    await registerDefaultJobHandlers(jobQueue, {
      db: drizzleHandle.db,
      mailer,
      storage,
      logger,
    });
  }

  const realtimeBroker =
    ENV.REALTIME_BROKER === 'postgres'
      ? await createPostgresRealtimeBroker({
          url: ENV.DATABASE_DIRECT_URL ?? ENV.DATABASE_URL,
        })
      : createMemoryRealtimeBroker();

  let webSocketAdapter: WebSocketAdapter | undefined;

  const app = createApp({
    dbHealth: drizzleHandle,
    logger,
    db: drizzleHandle.db,
    auth,
    storage,
    jobQueue,
    realtimeBroker,
    onWebSocketAdapter: (adapter) => {
      webSocketAdapter = adapter;
    },
    stripeClient,
    stripeWebhookSecret: ENV.STRIPE_WEBHOOK_SECRET,
    stripeProPriceId: ENV.STRIPE_PRO_PRICE_ID,
    webOrigin: ENV.WEB_ORIGIN,
    trustedOrigins,
    rateLimitEnabled: ENV.APP_ENV === 'prod',
    turnstileSecretKey: ENV.TURNSTILE_SECRET_KEY,
    apiDocsEnabled: ENV.OPENAPI_DOCS_ENABLED,
  });

  const server = await createServer({
    fetch: app.fetch,
    port: ENV.PORT,
    hostname: ENV.HOST,
    webSocketAdapter,
  });

  logger.info(
    { port: server.port, hostname: server.hostname, url: server.url },
    'API server listening',
  );

  onShutdown(
    async () => {
      await server.close();
      await realtimeBroker.close();
      await jobQueue.stop();
      await drizzleHandle.close();
      await sentry.flush();
      await telemetry.shutdown();
      logger.info('API server stopped');
    },
    { drainTimeoutMs: 10_000, logger },
  );
}

try {
  await main();
} catch (error: unknown) {
  captureServerException(error, { path: 'api:startup' });
  await flushServerSentry();
  process.stderr.write(`Fatal API startup error: ${String(error)}\n`);
  process.exitCode = 1;
}
