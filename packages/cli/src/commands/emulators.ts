import { createBirdClient, createBirdEmulatorFetch, syncBirdTemplates } from '@starter/email';
import { compileBirdEmailTemplates } from '@starter/email/templates';
import { createLogger, createServer, onShutdown } from '@starter/runtime';
import { createEmulator } from 'emulate';
import { z } from 'zod';

const emulatorEnvSchema = z.object({
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  BIRD_EMULATOR_PORT: z.coerce.number().int().min(0).default(0),
  STRIPE_API_PORT: z.coerce.number().int().min(0).optional(),
  BIRD_API_KEY: z.string().min(1).default('bird_local_dev_key'),
});

export async function runEmulatorsCommand(): Promise<void> {
  await import('varlock/auto-load');
  const { ENV } = await import('varlock/env');
  const env = emulatorEnvSchema.parse(ENV);

  const logger = createLogger({ level: env.LOG_LEVEL });
  const birdPort = env.BIRD_EMULATOR_PORT;
  const stripePort = env.STRIPE_API_PORT ?? 0;

  const [birdServer, stripeEmulator] = await Promise.all([
    createServer({
      port: birdPort,
      hostname: '127.0.0.1',
      fetch: createBirdEmulatorFetch(),
    }),
    createEmulator({
      service: 'stripe',
      port: stripePort,
      hostname: '127.0.0.1',
    }),
  ]);

  const templates = await compileBirdEmailTemplates();
  const syncResults = await syncBirdTemplates({
    client: createBirdClient({
      apiKey: env.BIRD_API_KEY,
      apiBaseUrl: birdServer.url,
    }),
    templates,
    logger,
  });

  const resolvedStripePort = Number.parseInt(new URL(stripeEmulator.url).port, 10);
  logger.info(
    { url: birdServer.url, templates: syncResults.length },
    'Bird email emulator listening',
  );
  logger.info(
    {
      url: stripeEmulator.url,
      env: `STRIPE_API_HOST=127.0.0.1 STRIPE_API_PORT=${String(resolvedStripePort)} STRIPE_API_PROTOCOL=http`,
    },
    'Stripe emulator listening',
  );

  onShutdown(
    async () => {
      await Promise.all([birdServer.close(), stripeEmulator.close()]);
      logger.info('Emulators stopped');
    },
    { drainTimeoutMs: 5000, logger },
  );
}
