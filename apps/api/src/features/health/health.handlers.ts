import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import type { HealthLiveResponse, HealthReadyResponse } from '@starter/contracts';
import type { DbClient } from '@starter/runtime/types';
import { healthLiveRoute, healthReadyRoute } from './health.routes.ts';

const DB_PROBE_TIMEOUT_MS = 2000;

const healthLiveResponse = { status: 'ok' } satisfies HealthLiveResponse;

const healthReadyResponses = {
  healthy: {
    status: 'ok',
    checks: { database: 'ok' },
  },
  degraded: {
    status: 'degraded',
    checks: { database: 'error' },
  },
} satisfies {
  healthy: HealthReadyResponse;
  degraded: HealthReadyResponse;
};

export function createHealthRouter(db: DbClient) {
  const routes = [
    defineOpenAPIRoute({
      route: healthLiveRoute,
      handler: (c) => c.json(healthLiveResponse, 200),
      addRoute: true,
    }),
    defineOpenAPIRoute({
      route: healthReadyRoute,
      handler: async (c) => {
        const ok = await db.ping(DB_PROBE_TIMEOUT_MS);
        if (ok) {
          return c.json(healthReadyResponses.healthy, 200);
        }

        return c.json(healthReadyResponses.degraded, 503);
      },
      addRoute: true,
    }),
  ] as const;

  return new OpenAPIHono().openapiRoutes(routes);
}
