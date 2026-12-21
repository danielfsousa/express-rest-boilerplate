import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
import {
  createRequireMerchantStoreMiddleware,
  resolvePublicStore,
} from '#/middleware/store-context.ts';
import { defineApiRoute } from '#/openapi.ts';
import {
  createBookRoute,
  deleteBookRoute,
  getBookCoverRoute,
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

export function createBooksRouter({ db, auth, storage }: AppContainer) {
  const requireCreateBook = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { book: ['create'] },
  });
  const requireUpdateBook = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { book: ['update'] },
  });
  const requireDeleteBook = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { book: ['delete'] },
  });

  const routes = [
    defineApiRoute({
      route: listBooksRoute,
      async handler(c) {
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
    }),
    defineApiRoute({
      route: getBookRoute,
      async handler(c) {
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
    }),
    defineApiRoute({
      route: createBookRoute,
      middleware: requireCreateBook,
      async handler(c) {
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
    }),
    defineApiRoute({
      route: updateBookRoute,
      middleware: requireUpdateBook,
      async handler(c) {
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
    }),
    defineApiRoute({
      route: deleteBookRoute,
      middleware: requireDeleteBook,
      async handler(c) {
        const { bookId } = c.req.valid('param');
        const deleted = await deleteBookForStore({ db, store: c.get('store'), bookId, storage });
        if (!deleted) {
          return c.json({ error: 'Book not found' }, 404);
        }

        return c.json({ deleted: true as const }, 200);
      },
    }),
    defineApiRoute({
      route: uploadBookCoverRoute,
      middleware: requireUpdateBook,
      async handler(c) {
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
    }),
    defineApiRoute({
      route: getBookCoverRoute,
      async handler(c) {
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

        const cover = await getBookCover({ db, store, bookId, storage });
        if (!cover) {
          return c.json({ error: 'Cover not found' }, 404);
        }

        return new Response(new Uint8Array(cover.body), {
          status: 200,
          headers: {
            'content-type': cover.contentType,
            'cache-control': 'public, max-age=3600',
          },
        });
      },
    }),
  ] as const;

  return new OpenAPIHono().openapiRoutes(routes);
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
