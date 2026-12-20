import { and, asc, eq, gte, sql } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { books } from '../schema/index.ts';
import { runInStore } from './shared.ts';
import type { StoreRepositoryOptions } from './shared.ts';

export function createBooksRepository(
  db: DbExecutor,
  storeId: string,
  options?: StoreRepositoryOptions,
) {
  const inStoreContext = options?.inStoreContext ?? false;

  return {
    async findById(bookId: string) {
      const [row] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select()
            .from(books)
            .where(and(eq(books.id, bookId), eq(books.storeId, storeId)))
            .limit(1),
      });
      return row ?? null;
    },

    async listAllOrdered() {
      return await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select({
              id: books.id,
              sku: books.sku,
              title: books.title,
              author: books.author,
              priceCents: books.priceCents,
              currency: books.currency,
              stock: books.stock,
              published: books.published,
            })
            .from(books)
            .where(eq(books.storeId, storeId))
            .orderBy(asc(books.createdAt)),
      });
    },

    async countPublished() {
      const [row] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select({ count: sql<number>`count(*)::int` })
            .from(books)
            .where(and(eq(books.storeId, storeId), eq(books.published, true))),
      });
      return row?.count ?? 0;
    },

    async create(values: Omit<typeof books.$inferInsert, 'storeId'>) {
      const [created] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .insert(books)
            .values({
              ...values,
              storeId,
            })
            .returning(),
      });
      return created ?? null;
    },

    async updateById(bookId: string, patch: Partial<typeof books.$inferInsert>) {
      const [updated] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .update(books)
            .set(patch)
            .where(and(eq(books.id, bookId), eq(books.storeId, storeId)))
            .returning(),
      });
      return updated ?? null;
    },

    async decrementPublishedStock(bookId: string, quantity: number) {
      const [decremented] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .update(books)
            .set({
              stock: sql`${books.stock} - ${quantity}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(books.id, bookId),
                eq(books.storeId, storeId),
                eq(books.published, true),
                gte(books.stock, quantity),
              ),
            )
            .returning(),
      });
      return decremented ?? null;
    },

    async incrementStock(bookId: string, quantity: number) {
      const [incremented] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .update(books)
            .set({
              stock: sql`${books.stock} + ${quantity}`,
              updatedAt: new Date(),
            })
            .where(and(eq(books.id, bookId), eq(books.storeId, storeId)))
            .returning(),
      });
      return incremented ?? null;
    },

    async deleteById(bookId: string) {
      const [deleted] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .delete(books)
            .where(and(eq(books.id, bookId), eq(books.storeId, storeId)))
            .returning({ id: books.id, coverKey: books.coverKey }),
      });
      return deleted ?? null;
    },
  };
}
