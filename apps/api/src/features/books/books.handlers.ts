import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { formatErrorResponse, toHttpStatus } from '#/errors.ts';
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

  return new OpenAPIHono().openapiRoutes([
    defineApiRoute({
      route: listBooksRoute,
      async handler(c, { param, query }) {
        const store = await resolvePublicStore({
          db,
          auth,
          headers: c.req.raw.headers,
          storeSlug: param.storeSlug,
        });
        if (!store) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Store not found' }),
            404,
          );
        }

        return await listBooksForStore({ db, store, query });
      },
    }),
    defineApiRoute({
      route: getBookRoute,
      async handler(c, { param }) {
        const store = await resolvePublicStore({
          db,
          auth,
          headers: c.req.raw.headers,
          storeSlug: param.storeSlug,
        });
        if (!store) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Store not found' }),
            404,
          );
        }

        const book = await getBookForStore({ db, store, bookId: param.bookId });
        if (!book) {
          return c.json(formatErrorResponse({ code: 'NOT_FOUND', message: 'Book not found' }), 404);
        }

        return book;
      },
    }),
    defineApiRoute({
      route: createBookRoute,
      middleware: requireCreateBook,
      async handler(c, { json }) {
        const result = await createBookForStore({
          db,
          store: c.get('store'),
          input: json,
        });
        if (!result.ok) {
          return c.json(
            formatErrorResponse({ code: result.code, message: result.message }),
            toHttpStatus(result.code),
          );
        }

        c.status(201);
        return result.book;
      },
    }),
    defineApiRoute({
      route: updateBookRoute,
      middleware: requireUpdateBook,
      async handler(c, { param, json }) {
        const result = await updateBookForStore({
          db,
          store: c.get('store'),
          bookId: param.bookId,
          input: json,
        });
        if (!result.ok) {
          return c.json(
            formatErrorResponse({ code: result.code, message: result.message }),
            toHttpStatus(result.code),
          );
        }

        return result.book;
      },
    }),
    defineApiRoute({
      route: deleteBookRoute,
      middleware: requireDeleteBook,
      async handler(c, { param }) {
        const deleted = await deleteBookForStore({
          db,
          store: c.get('store'),
          bookId: param.bookId,
          storage,
        });
        if (!deleted) {
          return c.json(formatErrorResponse({ code: 'NOT_FOUND', message: 'Book not found' }), 404);
        }

        return { deleted: true as const };
      },
    }),
    defineApiRoute({
      route: uploadBookCoverRoute,
      middleware: requireUpdateBook,
      async handler(c, { param }) {
        const formData = await c.req.formData();
        const fileEntry = formData.get('file');
        if (!isUploadedFile(fileEntry)) {
          return c.json(
            formatErrorResponse({
              code: 'VALIDATION_ERROR',
              message: 'Missing file field in multipart form data',
            }),
            400,
          );
        }

        const result = await uploadBookCover({
          db,
          store: c.get('store'),
          bookId: param.bookId,
          file: fileEntry,
          storage,
        });
        if (!result.ok) {
          return c.json(
            formatErrorResponse({ code: result.code, message: result.message }),
            toHttpStatus(result.code),
          );
        }

        return { coverKey: result.coverKey, coverUrl: result.coverUrl };
      },
    }),
    defineApiRoute({
      route: getBookCoverRoute,
      async handler(c, { param }) {
        const store = await resolvePublicStore({
          db,
          auth,
          headers: c.req.raw.headers,
          storeSlug: param.storeSlug,
        });
        if (!store) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Store not found' }),
            404,
          );
        }

        const cover = await getBookCover({ db, store, bookId: param.bookId, storage });
        if (!cover) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Cover not found' }),
            404,
          );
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
  ]);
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
