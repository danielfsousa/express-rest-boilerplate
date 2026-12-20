import { OpenAPIHono } from '@hono/zod-openapi';
import type { Database } from '@starter/db';
import { createRequireAdminMiddleware } from '#/middleware/store-context.ts';
import type { AuthVariables } from '#/middleware/store-context.ts';
import type { AuthInstance } from '../auth/auth.service.ts';
import {
  getAdminOverviewRoute,
  updateAdminStorePlanRoute,
  updateAdminUserRoute,
} from './admin.routes.ts';
import { getAdminOverview, updateAdminStorePlan, updateAdminUser } from './admin.service.ts';

export interface CreateAdminRouterOptions {
  db: Database;
  auth: AuthInstance;
}

export function createAdminRouter({ db, auth }: CreateAdminRouterOptions) {
  const requireAdmin = createRequireAdminMiddleware(auth);
  const router = new OpenAPIHono<{ Variables: AuthVariables }>();
  router.use('/api/v1/admin/*', requireAdmin);

  return router
    .openapi(getAdminOverviewRoute, async (c) => {
      const overview = await getAdminOverview(db);
      return c.json(overview, 200);
    })
    .openapi(updateAdminStorePlanRoute, async (c) => {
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
    })
    .openapi(updateAdminUserRoute, async (c) => {
      const { userId } = c.req.valid('param');
      const body = c.req.valid('json');

      const result = await updateAdminUser({
        db,
        actorUserId: c.get('user').id,
        userId,
        input: body,
      });
      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }

      return c.json(result.user, 200);
    });
}
