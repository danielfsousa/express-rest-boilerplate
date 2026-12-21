import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { createRequireMerchantStoreMiddleware } from '#/middleware/store-context.ts';
import type { MerchantStoreVariables } from '#/middleware/store-context.ts';
import { createBooksExportRoute, getExportRoute, listExportsRoute } from './exports.routes.ts';
import {
  createBooksExportForStore,
  getExportForStore,
  listExportsForStore,
} from './exports.service.ts';

type MerchantEnv = { Variables: MerchantStoreVariables };

export function createExportsRouter({ db, auth, storage, jobQueue }: AppContainer) {
  const router = new OpenAPIHono<MerchantEnv>();
  router.post(
    '/books',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { export: ['create'] } }),
  );
  router.get(
    '*',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { export: ['read'] } }),
  );

  const routes = [
    defineOpenAPIRoute<typeof createBooksExportRoute, MerchantEnv, true>({
      route: createBooksExportRoute,
      handler: async (c) => {
        const created = await createBooksExportForStore({
          db,
          store: c.get('store'),
          userId: c.get('user').id,
          jobQueue,
        });
        return c.json(created, 202);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof listExportsRoute, MerchantEnv, true>({
      route: listExportsRoute,
      handler: async (c) => {
        const items = await listExportsForStore({ db, store: c.get('store') });
        return c.json({ items }, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof getExportRoute, MerchantEnv, true>({
      route: getExportRoute,
      handler: async (c) => {
        const { exportId } = c.req.valid('param');
        const exp = await getExportForStore({ db, store: c.get('store'), exportId });
        if (!exp) {
          return c.json({ error: 'Export not found' }, 404);
        }
        return c.json(exp, 200);
      },
      addRoute: true,
    }),
  ] as const;

  return router.openapiRoutes(routes).get('/:exportId/download', async (c) => {
    const store = c.get('store');
    const exp = await getExportForStore({
      db,
      store,
      exportId: c.req.param('exportId'),
    });
    if (!exp || !exp.fileKey) {
      return c.json({ error: 'Export file not found' }, 404);
    }

    const stored = await storage.getObject(exp.fileKey);
    if (!stored) {
      return c.json({ error: 'Export file not found' }, 404);
    }

    return new Response(new Uint8Array(stored.body), {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="books-${store.slug}-${exp.id}.csv"`,
      },
    });
  });
}
