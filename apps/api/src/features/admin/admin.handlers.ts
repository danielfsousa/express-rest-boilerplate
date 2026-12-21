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
  const routes = [
    defineOpenAPIRoute({
      route: {
        ...getAdminOverviewRoute,
        middleware: createRequireAdminMiddleware(auth, { platformStore: ['read'] }),
      },
      handler: async (c) => {
        const overview = await getAdminOverview(db);
        return c.json(overview, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute({
      route: {
        ...updateAdminStorePlanRoute,
        middleware: createRequireAdminMiddleware(auth, { platformStore: ['managePlan'] }),
      },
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
    defineOpenAPIRoute({
      route: {
        ...updateAdminUserRoute,
        middleware: createRequireAdminMiddleware(auth, { platformUser: ['manage'] }),
      },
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

  return new OpenAPIHono().openapiRoutes(routes);
}
