import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
import { createRequireAuthMiddleware } from '#/middleware/store-context.ts';
import type { AuthVariables } from '#/middleware/store-context.ts';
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

type AuthedEnv = { Variables: AuthVariables };

export function createStoresRouter({ db, auth }: AppContainer) {
  const requireAuth = createRequireAuthMiddleware(auth);

  const authedRouter = new OpenAPIHono<AuthedEnv>();
  authedRouter.use('/', requireAuth);
  authedRouter.patch('/:storeSlug', requireAuth);

  const authedRoutes = [
    defineOpenAPIRoute<typeof listStoresRoute, AuthedEnv, true>({
      route: listStoresRoute,
      handler: async (c) => {
        const stores = await listStoresForUser({
          db,
          userId: c.get('user').id,
        });
        return c.json({ stores }, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof createStoreRoute, AuthedEnv, true>({
      route: createStoreRoute,
      handler: async (c) => {
        const body = c.req.valid('json');
        const result = await createStoreForUser({
          db,
          userId: c.get('user').id,
          input: body,
        });

        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json(result.store, 201);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof updateStoreRoute, AuthedEnv, true>({
      route: updateStoreRoute,
      handler: async (c) => {
        const { storeSlug } = c.req.valid('param');
        const body = c.req.valid('json');
        const result = await updateStoreForUser({
          db,
          userId: c.get('user').id,
          slug: storeSlug,
          input: body,
        });

        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json(result.store, 200);
      },
      addRoute: true,
    }),
  ] as const;

  const publicRoutes = [
    defineOpenAPIRoute({
      route: getStoreRoute,
      handler: async (c) => {
        const { storeSlug } = c.req.valid('param');
        const store = await getStoreBySlug({
          db,
          slug: storeSlug,
        });
        if (!store) {
          return c.json({ error: 'Store not found' }, 404);
        }
        return c.json(store, 200);
      },
      addRoute: true,
    }),
  ] as const;

  return new OpenAPIHono()
    .openapiRoutes(publicRoutes)
    .route('/', authedRouter.openapiRoutes(authedRoutes));
}
