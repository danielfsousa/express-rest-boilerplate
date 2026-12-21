import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { formatErrorResponse, toHttpStatus } from '#/errors.ts';
import { createRequireAuthMiddleware } from '#/middleware/store-context.ts';
import { defineApiRoute } from '#/openapi.ts';
import { storeNotFoundError } from './stores.errors.ts';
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

export function createStoresRouter({ db, auth }: AppContainer) {
  const requireAuth = createRequireAuthMiddleware(auth);

  return new OpenAPIHono().openapiRoutes([
    defineApiRoute({
      route: getStoreRoute,
      async handler(c, { param }) {
        const store = await getStoreBySlug({
          db,
          slug: param.storeSlug,
        });
        if (!store) {
          c.status(404);
          return storeNotFoundError(param.storeSlug);
        }
        return store;
      },
    }),
    defineApiRoute({
      route: listStoresRoute,
      middleware: requireAuth,
      async handler(c) {
        const stores = await listStoresForUser({
          db,
          userId: c.get('user').id,
        });
        return { stores };
      },
    }),
    defineApiRoute({
      route: createStoreRoute,
      middleware: requireAuth,
      async handler(c, { json }) {
        const result = await createStoreForUser({
          db,
          userId: c.get('user').id,
          input: json,
        });

        if (!result.ok) {
          c.status(toHttpStatus(result.code));
          return formatErrorResponse({ code: result.code, message: result.message });
        }

        c.status(201);
        return result.store;
      },
    }),
    defineApiRoute({
      route: updateStoreRoute,
      middleware: requireAuth,
      async handler(c, { param, json }) {
        const result = await updateStoreForUser({
          db,
          userId: c.get('user').id,
          slug: param.storeSlug,
          input: json,
        });

        if (!result.ok) {
          c.status(toHttpStatus(result.code));
          return formatErrorResponse({ code: result.code, message: result.message });
        }

        return result.store;
      },
    }),
  ]);
}
