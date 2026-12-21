import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
import { createRequireAdminMiddleware } from '#/middleware/store-context.ts';
import type { AuthVariables } from '#/middleware/store-context.ts';
import {
  getAdminOverviewRoute,
  updateAdminStorePlanRoute,
  updateAdminUserRoute,
} from './admin.routes.ts';
import { getAdminOverview, updateAdminStorePlan, updateAdminUser } from './admin.service.ts';

type AdminEnv = { Variables: AuthVariables };

export function createAdminRouter({ db, auth }: AppContainer) {
  const router = new OpenAPIHono<AdminEnv>();
  router.get('/overview', createRequireAdminMiddleware(auth, { platformStore: ['read'] }));
  router.patch(
    '/stores/:storeSlug/plan',
    createRequireAdminMiddleware(auth, { platformStore: ['managePlan'] }),
  );
  router.patch('/users/:userId', createRequireAdminMiddleware(auth, { platformUser: ['manage'] }));

  const routes = [
    defineOpenAPIRoute<typeof getAdminOverviewRoute, AdminEnv, true>({
      route: getAdminOverviewRoute,
      handler: async (c) => {
        const overview = await getAdminOverview(db);
        return c.json(overview, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof updateAdminStorePlanRoute, AdminEnv, true>({
      route: updateAdminStorePlanRoute,
      handler: async (c) => {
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
    defineOpenAPIRoute<typeof updateAdminUserRoute, AdminEnv, true>({
      route: updateAdminUserRoute,
      handler: async (c) => {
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

  return router.openapiRoutes(routes);
}
