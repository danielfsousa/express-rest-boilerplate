import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
import {
  createRequireMerchantStoreMiddleware,
  resolvePublicStore,
} from '#/middleware/store-context.ts';
import type { MerchantStoreVariables } from '#/middleware/store-context.ts';
import {
  createBookRoute,
  deleteBookRoute,
  getBookRoute,
  listBooksRoute,
  updateBookRoute,
  uploadBookCoverRoute,
} from './books.routes.ts';
import {
  createBookForStore,
  deleteBookForStore,
  getBookCover,
  getBookForStore,
  listBooksForStore,
  updateBookForStore,
  uploadBookCover,
} from './books.service.ts';

type MerchantEnv = { Variables: MerchantStoreVariables };

export function createBooksRouter({ db, auth, storage }: AppContainer) {
  const merchantRouter = new OpenAPIHono<MerchantEnv>();
  merchantRouter.post(
    '/',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { book: ['create'] } }),
  );
  merchantRouter.patch(
    '/:bookId',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { book: ['update'] } }),
  );
  merchantRouter.delete(
    '/:bookId',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { book: ['delete'] } }),
  );
  merchantRouter.post(
    '/:bookId/cover',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { book: ['update'] } }),
  );

  const merchantRoutes = [
    defineOpenAPIRoute<typeof createBookRoute, MerchantEnv, true>({
      route: createBookRoute,
      handler: async (c) => {
        const body = c.req.valid('json');
        const result = await createBookForStore({
          db,
          store: c.get('store'),
          input: body,
        });
        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json(result.book, 201);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof updateBookRoute, MerchantEnv, true>({
      route: updateBookRoute,
      handler: async (c) => {
        const { bookId } = c.req.valid('param');
        const body = c.req.valid('json');
        const result = await updateBookForStore({
          db,
          store: c.get('store'),
          bookId,
          input: body,
        });
        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json(result.book, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof deleteBookRoute, MerchantEnv, true>({
      route: deleteBookRoute,
      handler: async (c) => {
        const { bookId } = c.req.valid('param');
        const deleted = await deleteBookForStore({ db, store: c.get('store'), bookId, storage });
        if (!deleted) {
          return c.json({ error: 'Book not found' }, 404);
        }

        return c.json({ deleted: true as const }, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof uploadBookCoverRoute, MerchantEnv, true>({
      route: uploadBookCoverRoute,
      handler: async (c) => {
        const { bookId } = c.req.valid('param');
        const formData = await c.req.formData();
        const fileEntry = formData.get('file');
        if (!isUploadedFile(fileEntry)) {
          return c.json({ error: 'Missing file field in multipart form data' }, 400);
        }

        const result = await uploadBookCover({
          db,
          store: c.get('store'),
          bookId,
          file: fileEntry,
          storage,
        });
        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json({ coverKey: result.coverKey, coverUrl: result.coverUrl }, 200);
      },
      addRoute: true,
    }),
  ] as const;

  const publicRoutes = [
    defineOpenAPIRoute({
      route: listBooksRoute,
      handler: async (c) => {
        const { storeSlug } = c.req.valid('param');
        const store = await resolvePublicStore({
          db,
          auth,
          headers: c.req.raw.headers,
          storeSlug,
        });
        if (!store) {
          return c.json({ error: 'Store not found' }, 404);
        }

        const query = c.req.valid('query');
        const result = await listBooksForStore({ db, store, query });
        return c.json(result, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute({
      route: getBookRoute,
      handler: async (c) => {
        const { storeSlug, bookId } = c.req.valid('param');
        const store = await resolvePublicStore({
          db,
          auth,
          headers: c.req.raw.headers,
          storeSlug,
        });
        if (!store) {
          return c.json({ error: 'Store not found' }, 404);
        }

        const book = await getBookForStore({ db, store, bookId });
        if (!book) {
          return c.json({ error: 'Book not found' }, 404);
        }

        return c.json(book, 200);
      },
      addRoute: true,
    }),
  ] as const;

  return new OpenAPIHono()
    .openapiRoutes(publicRoutes)
    .get('/:bookId/cover', async (c) => {
      const store = await resolvePublicStore({
        db,
        auth,
        headers: c.req.raw.headers,
        storeSlug: c.req.param('storeSlug') ?? '',
      });
      if (!store) {
        return c.json({ error: 'Store not found' }, 404);
      }

      const cover = await getBookCover({
        db,
        store,
        bookId: c.req.param('bookId'),
        storage,
      });
      if (!cover) {
        return c.json({ error: 'Cover not found' }, 404);
      }

      const body = new Uint8Array(cover.body);
      return new Response(body, {
        status: 200,
        headers: {
          'content-type': cover.contentType,
          'cache-control': 'public, max-age=3600',
        },
      });
    })
    .route('/', merchantRouter.openapiRoutes(merchantRoutes));
}

function isUploadedFile(value: unknown): value is File {
  return (
    typeof value === 'object' &&
    value !== null &&
    'arrayBuffer' in value &&
    typeof value.arrayBuffer === 'function' &&
    'type' in value &&
    typeof value.type === 'string' &&
    'size' in value &&
    typeof value.size === 'number'
  );
}
