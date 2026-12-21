import { createDb } from '@starter/db';
import { createMailer } from '@starter/email';
import { createMemoryStorage } from '@starter/runtime/storage';
import { createAuth } from '#/features/auth/auth.service.ts';
import { createStripeClient } from '#/features/billing/billing.service.ts';

export function createTestStripeClient() {
  return createStripeClient({ secretKey: 'sk_test_unit_placeholder' });
}

/**
 * Provides real, lightweight core dependencies (disconnected pg pool, Better Auth
 * instance, in-memory object storage, Stripe SDK client) for unit/health tests
 * that do not hit Postgres or Stripe.
 */
export function createTestCoreDeps() {
  const dbHandle = createDb('postgres://localhost/unit_test', 1);
  const stripeClient = createTestStripeClient();
  const auth = createAuth({
    db: dbHandle.db,
    secret: 'unit-test-placeholder-secret-32chars',
    baseURL: 'http://localhost',
    trustedOrigins: ['http://localhost'],
    mailer: createMailer({ provider: 'noop', fromEmail: 'noop@localhost' }),
    stripeClient,
    stripeWebhookSecret: 'whsec_test_unit_placeholder',
  });

  return {
    db: dbHandle.db,
    auth,
    storage: createMemoryStorage(),
    stripeClient,
    close: () => dbHandle.close(),
  };
}
