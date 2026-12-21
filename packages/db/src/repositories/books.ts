import { and, eq, gte, sql } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { books } from '../schema/index.ts';
import { StoreScopedRepository } from './shared.ts';
import type { StoreRepositoryOptions } from './shared.ts';

export class BooksRepository extends StoreScopedRepository {
  async findById(bookId: string) {
    return await this.run((tx) =>
      tx.query.books.findFirst({
        where: { id: bookId, storeId: this.storeId },
      }),
    );
  }

  async listAllOrdered() {
    return await this.run((tx) =>
      tx.query.books.findMany({
        where: { storeId: this.storeId },
        columns: {
          id: true,
          sku: true,
          title: true,
          author: true,
          priceCents: true,
          currency: true,
          stock: true,
          published: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    );
  }

  async countPublished() {
    const [row] = await this.run((tx) =>
      tx
        .select({ count: sql<number>`count(*)::int` })
        .from(books)
        .where(and(eq(books.storeId, this.storeId), eq(books.published, true))),
    );
    return row?.count ?? 0;
  }

  async create(values: Omit<typeof books.$inferInsert, 'storeId'>) {
    const [created] = await this.run((tx) =>
      tx
        .insert(books)
        .values({ ...values, storeId: this.storeId })
        .returning(),
    );
    return created;
  }

  async updateById(bookId: string, patch: Partial<typeof books.$inferInsert>) {
    const [updated] = await this.run((tx) =>
      tx
        .update(books)
        .set(patch)
        .where(and(eq(books.id, bookId), eq(books.storeId, this.storeId)))
        .returning(),
    );
    return updated;
  }

  async decrementPublishedStock(bookId: string, quantity: number) {
    const [decremented] = await this.run((tx) =>
      tx
        .update(books)
        .set({
          stock: sql`${books.stock} - ${quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(books.id, bookId),
            eq(books.storeId, this.storeId),
            eq(books.published, true),
            gte(books.stock, quantity),
          ),
        )
        .returning(),
    );
    return decremented;
  }

  async incrementStock(bookId: string, quantity: number) {
    const [incremented] = await this.run((tx) =>
      tx
        .update(books)
        .set({
          stock: sql`${books.stock} + ${quantity}`,
          updatedAt: new Date(),
        })
        .where(and(eq(books.id, bookId), eq(books.storeId, this.storeId)))
        .returning(),
    );
    return incremented;
  }

  async deleteById(bookId: string) {
    const [deleted] = await this.run((tx) =>
      tx
        .delete(books)
        .where(and(eq(books.id, bookId), eq(books.storeId, this.storeId)))
        .returning({ id: books.id, coverKey: books.coverKey }),
    );
    return deleted;
  }
}

export function createBooksRepository(
  db: DbExecutor,
  storeId: string,
  options?: StoreRepositoryOptions,
): BooksRepository {
  return new BooksRepository(db, storeId, options);
}
