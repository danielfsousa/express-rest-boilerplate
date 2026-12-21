import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { formatErrorResponse } from '#/errors.ts';
import { createRequireMerchantStoreMiddleware } from '#/middleware/store-context.ts';
import { defineApiRoute } from '#/openapi.ts';
import {
  createBooksExportRoute,
  downloadExportRoute,
  getExportRoute,
  listExportsRoute,
} from './exports.routes.ts';
import {
  createBooksExportForStore,
  getExportForStore,
  listExportsForStore,
} from './exports.service.ts';

export function createExportsRouter({ db, auth, storage, jobQueue }: AppContainer) {
  const requireReadExport = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { export: ['read'] },
  });
  const requireCreateExport = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { export: ['create'] },
  });

  return new OpenAPIHono().openapiRoutes([
    defineApiRoute({
      route: createBooksExportRoute,
      middleware: requireCreateExport,
      async handler(c) {
        c.status(202);
        return await createBooksExportForStore({
          db,
          store: c.get('store'),
          userId: c.get('user').id,
          jobQueue,
        });
      },
    }),
    defineApiRoute({
      route: listExportsRoute,
      middleware: requireReadExport,
      async handler(c) {
        const items = await listExportsForStore({ db, store: c.get('store') });
        return { items };
      },
    }),
    defineApiRoute({
      route: getExportRoute,
      middleware: requireReadExport,
      async handler(c, { param }) {
        const exp = await getExportForStore({
          db,
          store: c.get('store'),
          exportId: param.exportId,
        });
        if (!exp) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Export not found' }),
            404,
          );
        }
        return exp;
      },
    }),
    defineApiRoute({
      route: downloadExportRoute,
      middleware: requireReadExport,
      async handler(c, { param }) {
        const store = c.get('store');
        const exp = await getExportForStore({ db, store, exportId: param.exportId });
        if (!exp || !exp.fileKey) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Export file not found' }),
            404,
          );
        }

        const stored = await storage.getObject(exp.fileKey);
        if (!stored) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Export file not found' }),
            404,
          );
        }

        return new Response(new Uint8Array(stored.body), {
          status: 200,
          headers: {
            'content-type': 'text/csv; charset=utf-8',
            'content-disposition': `attachment; filename="books-${store.slug}-${exp.id}.csv"`,
          },
        });
      },
    }),
  ]);
}
