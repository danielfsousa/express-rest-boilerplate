import { sql } from 'drizzle-orm';
import type { DatabaseTransaction, DbExecutor } from '../client.ts';
import { withStoreContext } from '../context.ts';
import { createBooksRepository } from './books.ts';
import { createExportsRepository } from './exports.ts';
import { createOrdersRepository } from './orders.ts';
import type { StoreRepositoryOptions } from './shared.ts';
import { createStoresRepository } from './stores.ts';
import { createSubscriptionsRepository } from './subscriptions.ts';
import { createUsersRepository } from './users.ts';

export { createBooksRepository } from './books.ts';
export { createExportsRepository } from './exports.ts';
export { createOrdersRepository } from './orders.ts';
export type { StoreRepositoryOptions } from './shared.ts';
export { createStoresRepository } from './stores.ts';
export { createSubscriptionsRepository } from './subscriptions.ts';
export { createUsersRepository } from './users.ts';

export interface StoreTransactionRepositories {
  tx: DatabaseTransaction;
  stores: ReturnType<typeof createStoresRepository>;
  subscriptions: ReturnType<typeof createSubscriptionsRepository>;
  users: ReturnType<typeof createUsersRepository>;
  books: ReturnType<typeof createBooksRepository>;
  orders: ReturnType<typeof createOrdersRepository>;
  exports: ReturnType<typeof createExportsRepository>;
}

export interface TransactionRepositories {
  tx: DatabaseTransaction;
  stores: ReturnType<typeof createStoresRepository>;
  subscriptions: ReturnType<typeof createSubscriptionsRepository>;
  users: ReturnType<typeof createUsersRepository>;
  forStore: (
    storeId: string,
    options?: StoreRepositoryOptions,
  ) => {
    books: ReturnType<typeof createBooksRepository>;
    orders: ReturnType<typeof createOrdersRepository>;
    exports: ReturnType<typeof createExportsRepository>;
  };
  withStore: <T>(
    storeId: string,
    fn: (storeRepos: StoreTransactionRepositories) => Promise<T>,
  ) => Promise<T>;
}

export function createRepositories(db: DbExecutor) {
  return {
    stores: createStoresRepository(db),
    subscriptions: createSubscriptionsRepository(db),
    users: createUsersRepository(db),
    forStore(storeId: string, options?: StoreRepositoryOptions) {
      return {
        books: createBooksRepository(db, storeId, options),
        orders: createOrdersRepository(db, storeId, options),
        exports: createExportsRepository(db, storeId, options),
      };
    },
  };
}

export async function withTransaction<T>(
  db: DbExecutor,
  fn: (repos: TransactionRepositories) => Promise<T>,
): Promise<T> {
  return await db.transaction(async (tx) => {
    const base = createRepositories(tx);
    return await fn({
      tx,
      ...base,
      withStore: async (storeId, storeFn) => {
        await tx.execute(sql`SELECT set_config('app.current_store_id', ${storeId}, true)`);
        return await storeFn(createStoreScopedRepos(tx, storeId));
      },
    });
  });
}

export async function withStoreTransaction<T>(
  db: DbExecutor,
  storeId: string,
  fn: (repos: StoreTransactionRepositories) => Promise<T>,
): Promise<T> {
  return await withStoreContext(db, storeId, async (tx) => fn(createStoreScopedRepos(tx, storeId)));
}

function createStoreScopedRepos(
  tx: DatabaseTransaction,
  storeId: string,
): StoreTransactionRepositories {
  const opts: StoreRepositoryOptions = { inStoreContext: true };
  return {
    tx,
    stores: createStoresRepository(tx),
    subscriptions: createSubscriptionsRepository(tx),
    users: createUsersRepository(tx),
    books: createBooksRepository(tx, storeId, opts),
    orders: createOrdersRepository(tx, storeId, opts),
    exports: createExportsRepository(tx, storeId, opts),
  };
}
