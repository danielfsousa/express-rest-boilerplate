import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
import { createRequireAdminMiddleware } from '#/middleware/store-context.ts';
import {
  getAdminOverviewRoute,
  updateAdminStorePlanRoute,
  updateAdminUserRoute,
} from './admin.routes.ts';
import { getAdminOverview, updateAdminStorePlan, updateAdminUser } from './admin.service.ts';

export function createAdminRouter({ db, auth }: AppContainer) {
  const requireReadPlatformStores = createRequireAdminMiddleware(auth, {
    platformStore: ['read'],
  });
  const requireManageStorePlan = createRequireAdminMiddleware(auth, {
    platformStore: ['managePlan'],
  });
  const requireManageUsers = createRequireAdminMiddleware(auth, {
    platformUser: ['manage'],
  });

  const routes = [
    defineOpenAPIRoute({
      route: { ...getAdminOverviewRoute, middleware: requireReadPlatformStores },
      async handler(c) {
        const overview = await getAdminOverview(db);
        return c.json(overview, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute({
      route: { ...updateAdminStorePlanRoute, middleware: requireManageStorePlan },
      async handler(c) {
        const { storeSlug } = c.req.valid('param');
        const body = c.req.valid('json');

        const summary = await updateAdminStorePlan({
          db,
          storeSlug,
          input: body,
        });
        if (!summary) {
          return c.json({ error: 'Store not found' }, 404);
        }

        return c.json(summary, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute({
      route: { ...updateAdminUserRoute, middleware: requireManageUsers },
      async handler(c) {
        const { userId } = c.req.valid('param');
        const body = c.req.valid('json');

        const result = await updateAdminUser({
          db,
          actorUserId: c.get('user').id,
          userId,
          input: body,
        });
        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json(result.user, 200);
      },
      addRoute: true,
    }),
  ] as const;

  return new OpenAPIHono().openapiRoutes(routes);
}
