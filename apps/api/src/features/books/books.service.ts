import type {
  Book,
  CreateBookInput,
  ListBooksQuery,
  ListBooksResponse,
  UpdateBookInput,
} from '@starter/contracts';
import {
  and,
  books,
  createBooksRepository,
  eq,
  ilike,
  or,
  sql,
  withStoreContext,
  withStoreTransaction,
} from '@starter/db';
import type { Database } from '@starter/db';
import type { ObjectStorage } from '@starter/runtime/storage';
import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';
import type { ResolvedStoreContext } from '#/middleware/store-context.ts';
import { assertCanPublishBook } from '../billing/billing.service.ts';
import {
  ALLOWED_COVER_TYPES,
  MAX_COVER_BYTES,
  buildBookCoverUrl,
  buildBookUpdatePatch,
  isUniqueViolation,
  toBook,
} from './books.mapper.ts';

export interface ListBooksParams {
  db: Database;
  store: ResolvedStoreContext;
  query: ListBooksQuery;
}

export type CreateBookResult = DomainResult<{ book: Book }, 'PLAN_LIMIT_EXCEEDED' | 'CONFLICT'>;

export interface CreateBookParams {
  db: Database;
  store: ResolvedStoreContext;
  input: CreateBookInput;
}

export interface GetBookParams {
  db: Database;
  store: ResolvedStoreContext;
  bookId: string;
}

export type UpdateBookResult = DomainResult<
  { book: Book },
  'PLAN_LIMIT_EXCEEDED' | 'NOT_FOUND' | 'CONFLICT'
>;

export interface UpdateBookParams {
  db: Database;
  store: ResolvedStoreContext;
  bookId: string;
  input: UpdateBookInput;
}

export interface DeleteBookParams {
  db: Database;
  store: ResolvedStoreContext;
  bookId: string;
  storage: ObjectStorage;
}

export type UploadCoverResult = DomainResult<
  { coverKey: string; coverUrl: string },
  'VALIDATION_ERROR' | 'NOT_FOUND' | 'PAYLOAD_TOO_LARGE'
>;

export interface UploadBookCoverParams {
  db: Database;
  store: ResolvedStoreContext;
  bookId: string;
  file: File;
  storage: ObjectStorage;
}

export interface GetBookCoverParams {
  db: Database;
  store: ResolvedStoreContext;
  bookId: string;
  storage: ObjectStorage;
}

export async function listBooksForStore({
  db,
  store,
  query,
}: ListBooksParams): Promise<ListBooksResponse> {
  return await withStoreContext(db, store.id, async (tx) => {
    const conditions = [eq(books.storeId, store.id)];
    if (!store.isMember || query.published === 'true') {
      conditions.push(eq(books.published, true));
    } else if (query.published === 'false') {
      conditions.push(eq(books.published, false));
    }
    if (query.q && query.q.trim().length > 0) {
      const pattern = `%${query.q.trim()}%`;
      const searchCond = or(ilike(books.title, pattern), ilike(books.author, pattern));
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const whereClause = and(...conditions);
    const [rows, countRows] = await Promise.all([
      tx
        .select()
        .from(books)
        .where(whereClause)
        .limit(query.limit)
        .offset(query.offset)
        .orderBy(books.createdAt),
      tx
        .select({ count: sql<number>`count(*)::int` })
        .from(books)
        .where(whereClause),
    ]);

    return {
      books: rows.map((row) => toBook(row, store.slug)),
      total: countRows[0]?.count ?? 0,
      limit: query.limit,
      offset: query.offset,
    };
  });
}

export async function createBookForStore({
  db,
  store,
  input,
}: CreateBookParams): Promise<CreateBookResult> {
  try {
    return await withStoreTransaction(db, store.id, async (repos) => {
      if (input.published) {
        const check = await assertCanPublishBook({
          db: repos.tx,
          storeId: store.id,
          inStoreContext: true,
        });
        if (!check.allowed) {
          return fail('PLAN_LIMIT_EXCEEDED', check.error);
        }
      }

      const created = await repos.books.create({
        sku: input.sku,
        title: input.title,
        author: input.author,
        description: input.description,
        priceCents: input.priceCents,
        currency: input.currency,
        stock: input.stock,
        published: input.published,
      });

      if (!created) {
        return fail('CONFLICT', 'Could not create book');
      }
      return { ok: true, book: toBook(created, store.slug) };
    });
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return fail('CONFLICT', 'A book with this SKU already exists in this store');
    }
    throw error;
  }
}

export async function getBookForStore({ db, store, bookId }: GetBookParams): Promise<Book | null> {
  const row = await createBooksRepository(db, store.id).findById(bookId);
  if (!row || (!store.isMember && !row.published)) {
    return null;
  }
  return toBook(row, store.slug);
}

export async function updateBookForStore({
  db,
  store,
  bookId,
  input,
}: UpdateBookParams): Promise<UpdateBookResult> {
  const patch = buildBookUpdatePatch(input);

  try {
    return await withStoreTransaction(db, store.id, async (repos) => {
      if (input.published === true) {
        const existing = await repos.books.findById(bookId);
        if (existing && !existing.published) {
          const check = await assertCanPublishBook({
            db: repos.tx,
            storeId: store.id,
            inStoreContext: true,
          });
          if (!check.allowed) {
            return fail('PLAN_LIMIT_EXCEEDED', check.error);
          }
        }
      }

      const updated = await repos.books.updateById(bookId, patch);
      if (!updated) {
        return fail('NOT_FOUND', 'Book not found');
      }
      return { ok: true, book: toBook(updated, store.slug) };
    });
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return fail('CONFLICT', 'A book with this SKU already exists in this store');
    }
    throw error;
  }
}

export async function deleteBookForStore({
  db,
  store,
  bookId,
  storage,
}: DeleteBookParams): Promise<boolean> {
  const deleted = await createBooksRepository(db, store.id).deleteById(bookId);
  if (!deleted) {
    return false;
  }
  if (deleted.coverKey) {
    await storage.deleteObject(deleted.coverKey);
  }
  return true;
}

export async function uploadBookCover({
  db,
  store,
  bookId,
  file,
  storage,
}: UploadBookCoverParams): Promise<UploadCoverResult> {
  const ext = ALLOWED_COVER_TYPES.get(file.type);
  if (!ext) {
    return fail('VALIDATION_ERROR', 'Cover must be image/jpeg, image/png, or image/webp');
  }
  if (file.size > MAX_COVER_BYTES) {
    return fail('PAYLOAD_TOO_LARGE', 'Cover image exceeds 5 MB limit');
  }

  const existing = await getBookForStore({ db, store, bookId });
  if (!existing) {
    return fail('NOT_FOUND', 'Book not found');
  }

  const coverKey = `stores/${store.id}/books/${bookId}/cover.${ext}`;
  await storage.putObject({
    key: coverKey,
    body: new Uint8Array(await file.arrayBuffer()),
    contentType: file.type,
  });

  await createBooksRepository(db, store.id).updateById(bookId, { coverKey, updatedAt: new Date() });

  if (existing.coverKey && existing.coverKey !== coverKey) {
    await storage.deleteObject(existing.coverKey);
  }

  return { ok: true, coverKey, coverUrl: buildBookCoverUrl(store.slug, bookId) };
}

export async function getBookCover({
  db,
  store,
  bookId,
  storage,
}: GetBookCoverParams): Promise<{ body: Uint8Array; contentType: string } | null> {
  const book = await getBookForStore({ db, store, bookId });
  if (!book?.coverKey) {
    return null;
  }
  return await storage.getObject(book.coverKey);
}
