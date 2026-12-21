import { createDbClient, createLogger } from '@starter/runtime';
import type { DbClient } from '@starter/runtime/types';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vite-plus/test';
import { createApp } from '../../src/app.ts';
import { createTestCoreDeps } from '../helpers/test-deps.ts';

describe('API health integration (@testcontainers/postgresql)', () => {
  const core = createTestCoreDeps();
  let container: Awaited<ReturnType<PostgreSqlContainer['start']>>;
  let connectionUri: string;
  let activeDb: DbClient | undefined;

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:17-alpine').start();
    connectionUri = container.getConnectionUri();
  }, 60_000);

  afterEach(async () => {
    await activeDb?.close();
    activeDb = undefined;
  });

  afterAll(async () => {
    await core.close();
    await container?.stop();
  }, 30_000);

  test('returns 200 on /health/ready against live Postgres', async () => {
    activeDb = createDbClient({ url: connectionUri });
    const logger = createLogger({ level: 'silent' });
    const app = createApp({
      dbHealth: activeDb,
      logger,
      db: core.db,
      auth: core.auth,
      storage: core.storage,
      stripeClient: core.stripeClient,
    });

    const readyRes = await app.fetch(new Request('http://localhost/health/ready'));
    expect(readyRes.status).toBe(200);
    expect(await readyRes.json()).toEqual({
      status: 'ok',
      checks: { database: 'ok' },
    });
  });

  test('returns 503 on /health/ready after database pool is closed', async () => {
    const db = createDbClient({ url: connectionUri });
    const logger = createLogger({ level: 'silent' });
    const app = createApp({
      dbHealth: db,
      logger,
      db: core.db,
      auth: core.auth,
      storage: core.storage,
      stripeClient: core.stripeClient,
    });

    await db.close();

    const readyRes = await app.fetch(new Request('http://localhost/health/ready'));
    expect(readyRes.status).toBe(503);
    expect(await readyRes.json()).toEqual({
      status: 'degraded',
      checks: { database: 'error' },
    });
  });
});
