import { sql } from 'drizzle-orm';
import type { DatabaseTransaction, DbExecutor } from '../client.ts';
import { withStoreContext } from '../context.ts';
import { BooksRepository } from './books.ts';
import { ExportsRepository } from './exports.ts';
import { OrdersRepository } from './orders.ts';
import type { StoreRepositoryOptions } from './shared.ts';
import { StoresRepository } from './stores.ts';
import { SubscriptionsRepository } from './subscriptions.ts';
import { UsersRepository } from './users.ts';

export { BooksRepository, createBooksRepository } from './books.ts';
export { ExportsRepository, createExportsRepository } from './exports.ts';
export { OrdersRepository, createOrdersRepository } from './orders.ts';
export { StoreScopedRepository } from './shared.ts';
export type { StoreRepositoryOptions } from './shared.ts';
export { StoresRepository, createStoresRepository } from './stores.ts';
export { SubscriptionsRepository, createSubscriptionsRepository } from './subscriptions.ts';
export { UsersRepository, createUsersRepository } from './users.ts';

export interface StoreTransactionRepositories {
  tx: DatabaseTransaction;
  stores: StoresRepository;
  subscriptions: SubscriptionsRepository;
  users: UsersRepository;
  books: BooksRepository;
  orders: OrdersRepository;
  exports: ExportsRepository;
}

export interface TransactionRepositories {
  tx: DatabaseTransaction;
  stores: StoresRepository;
  subscriptions: SubscriptionsRepository;
  users: UsersRepository;
  forStore: (
    storeId: string,
    options?: StoreRepositoryOptions,
  ) => {
    books: BooksRepository;
    orders: OrdersRepository;
    exports: ExportsRepository;
  };
  withStore: <T>(
    storeId: string,
    fn: (storeRepos: StoreTransactionRepositories) => Promise<T>,
  ) => Promise<T>;
}

export function createRepositories(db: DbExecutor) {
  return {
    stores: new StoresRepository(db),
    subscriptions: new SubscriptionsRepository(db),
    users: new UsersRepository(db),
    forStore(storeId: string, options?: StoreRepositoryOptions) {
      return {
        books: new BooksRepository(db, storeId, options),
        orders: new OrdersRepository(db, storeId, options),
        exports: new ExportsRepository(db, storeId, options),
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
    stores: new StoresRepository(tx),
    subscriptions: new SubscriptionsRepository(tx),
    users: new UsersRepository(tx),
    books: new BooksRepository(tx, storeId, opts),
    orders: new OrdersRepository(tx, storeId, opts),
    exports: new ExportsRepository(tx, storeId, opts),
  };
}
