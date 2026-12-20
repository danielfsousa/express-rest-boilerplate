import type { DbExecutor } from '../client.ts';
import { withStoreContext } from '../context.ts';

export interface StoreRepositoryOptions {
  inStoreContext?: boolean | undefined;
}

export interface RunInStoreParams<T> {
  db: DbExecutor;
  storeId: string;
  inStoreContext: boolean;
  fn: (tx: DbExecutor) => Promise<T>;
}

export async function runInStore<T>({
  db,
  storeId,
  inStoreContext,
  fn,
}: RunInStoreParams<T>): Promise<T> {
  if (inStoreContext) {
    return await fn(db);
  }
  return await withStoreContext(db, storeId, fn);
}
