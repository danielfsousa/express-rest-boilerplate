import { OpenAPIHono } from '@hono/zod-openapi';
import type { Database } from '@starter/db';
import { createRequireAuthMiddleware } from '#/middleware/store-context.ts';
import type { AuthVariables } from '#/middleware/store-context.ts';
import type { AuthInstance } from '../auth/auth.service.ts';
import {
  createStoreRoute,
  getStoreRoute,
  listStoresRoute,
  updateStoreRoute,
} from './stores.routes.ts';
import {
  createStoreForUser,
  getStoreBySlug,
  listStoresForUser,
  updateStoreForUser,
} from './stores.service.ts';

export interface CreateStoresRouterOptions {
  db: Database;
  auth: AuthInstance;
  multiTenancyEnabled: boolean;
}

export function createStoresRouter({ db, auth, multiTenancyEnabled }: CreateStoresRouterOptions) {
  const requireAuth = createRequireAuthMiddleware(auth);

  const authedRouter = new OpenAPIHono<{ Variables: AuthVariables }>();
  authedRouter.use('/api/v1/stores', requireAuth);
  authedRouter.patch('/api/v1/stores/:storeSlug', requireAuth);

  const authedRoutes = authedRouter
    .openapi(listStoresRoute, async (c) => {
      const stores = await listStoresForUser({
        db,
        userId: c.get('user').id,
        multiTenancyEnabled,
      });
      return c.json({ stores }, 200);
    })
    .openapi(createStoreRoute, async (c) => {
      const body = c.req.valid('json');
      const result = await createStoreForUser({
        db,
        userId: c.get('user').id,
        input: body,
        multiTenancyEnabled,
      });

      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }

      return c.json(result.store, 201);
    })
    .openapi(updateStoreRoute, async (c) => {
      const { storeSlug } = c.req.valid('param');
      const body = c.req.valid('json');
      const result = await updateStoreForUser({
        db,
        userId: c.get('user').id,
        slug: storeSlug,
        input: body,
        multiTenancyEnabled,
      });

      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }

      return c.json(result.store, 200);
    });

  return new OpenAPIHono()
    .openapi(getStoreRoute, async (c) => {
      const { storeSlug } = c.req.valid('param');
      const store = await getStoreBySlug({
        db,
        slug: storeSlug,
        multiTenancyEnabled,
      });
      if (!store) {
        return c.json({ error: 'Store not found' }, 404);
      }
      return c.json(store, 200);
    })
    .route('/', authedRoutes);
}
