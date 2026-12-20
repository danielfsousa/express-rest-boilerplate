import 'varlock/auto-load';
import { ENV } from 'varlock/env';
import { createDb } from '@starter/db';
import { createMailer } from '@starter/email';
import { createPgBossJobQueue, registerDefaultJobHandlers } from '@starter/jobs';
import { createLogger, onShutdown } from '@starter/runtime';
import { createS3Storage } from '@starter/runtime/storage';
import {
  captureServerException,
  flushServerSentry,
  initServerSentry,
} from '@starter/runtime/sentry';
import { initTelemetry } from '@starter/runtime/telemetry';

async function main(): Promise<void> {
  const telemetry = initTelemetry({
    serviceName:
      ENV.OTEL_SERVICE_NAME === 'bookstore-api' ? 'bookstore-worker' : ENV.OTEL_SERVICE_NAME,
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
    serviceName:
      ENV.OTEL_SERVICE_NAME === 'bookstore-api' ? 'bookstore-worker' : ENV.OTEL_SERVICE_NAME,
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
  const storage = createS3Storage({
    endpoint: ENV.S3_ENDPOINT,
    region: ENV.S3_REGION,
    accessKeyId: ENV.S3_ACCESS_KEY_ID,
    secretAccessKey: ENV.S3_SECRET_ACCESS_KEY,
    bucket: ENV.S3_BUCKET,
  });

  const queue = createPgBossJobQueue({
    connectionString: ENV.DATABASE_DIRECT_URL ?? ENV.DATABASE_URL,
    schema: 'pgboss',
    retryLimit: 3,
    retryDelay: 30,
    retryBackoff: true,
  });

  await queue.start();
  await registerDefaultJobHandlers(queue, {
    db: drizzleHandle.db,
    mailer,
    storage,
    logger,
  });

  logger.info('Worker started and listening for pg-boss jobs');

  onShutdown(
    async () => {
      await queue.stop();
      await drizzleHandle.close();
      await sentry.flush();
      await telemetry.shutdown();
      logger.info('Worker stopped');
    },
    { drainTimeoutMs: 10_000, logger },
  );
}

try {
  await main();
} catch (error: unknown) {
  captureServerException(error, { path: 'worker:startup' });
  await flushServerSentry();
  process.stderr.write(`Fatal worker startup error: ${String(error)}\n`);
  process.exitCode = 1;
}
