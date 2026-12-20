import { setTimeout as delay } from 'node:timers/promises';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { relations } from './relations.ts';

export function createDb(url: string, maxConnections = 10) {
  const pool = new Pool({
    connectionString: url,
    max: maxConnections,
    connectionTimeoutMillis: 5000,
  });
  pool.on('error', () => {});
  const db = drizzle({ client: pool, relations });
  return {
    db,
    ping: async (timeoutMs = 2000): Promise<boolean> => {
      const controller = new AbortController();
      try {
        const timeoutPromise = delay(timeoutMs, undefined, { signal: controller.signal }).then(
          () => {
            throw new Error(`Database ping timed out after ${String(timeoutMs)} ms`);
          },
        );
        await Promise.race([pool.query('SELECT 1'), timeoutPromise]);
        return true;
      } catch {
        return false;
      } finally {
        controller.abort();
      }
    },
    close: async (): Promise<void> => {
      await pool.end();
    },
  };
}

export type Database = ReturnType<typeof createDb>['db'];
export type DatabaseTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type DbExecutor = Database | DatabaseTransaction;

export async function migrateDb(adminUrl: string, migrationsFolder: string): Promise<void> {
  const pool = new Pool({
    connectionString: adminUrl,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });
  try {
    const db = drizzle({ client: pool, relations });
    await migrate(db, { migrationsFolder });
  } finally {
    await pool.end();
  }
}
