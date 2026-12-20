import { createDb } from '@starter/db';
import { createMailer } from '@starter/email';
import { createMemoryStorage } from '@starter/runtime/storage';
import { createAuth } from '#/features/auth/auth.service.ts';

/**
 * Provides real, lightweight core dependencies (disconnected pg pool, Better Auth
 * instance, in-memory object storage) for unit/health tests that do not hit Postgres.
 */
export function createTestCoreDeps() {
  const dbHandle = createDb('postgres://localhost/unit_test', 1);
  const auth = createAuth({
    db: dbHandle.db,
    secret: 'unit-test-placeholder-secret-32chars',
    baseURL: 'http://localhost',
    trustedOrigins: ['http://localhost'],
    mailer: createMailer({ provider: 'noop', fromEmail: 'noop@localhost' }),
  });

  return {
    db: dbHandle.db,
    auth,
    storage: createMemoryStorage(),
    close: () => dbHandle.close(),
  };
}
