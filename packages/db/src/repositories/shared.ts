import type { DbExecutor } from '../client.ts';
import { withStoreContext } from '../context.ts';

export interface StoreRepositoryOptions {
  inStoreContext?: boolean | undefined;
}

export abstract class StoreScopedRepository {
  protected readonly db: DbExecutor;
  protected readonly storeId: string;
  protected readonly inStoreContext: boolean;

  constructor(db: DbExecutor, storeId: string, options?: StoreRepositoryOptions) {
    this.db = db;
    this.storeId = storeId;
    this.inStoreContext = options?.inStoreContext ?? false;
  }

  protected async run<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    if (this.inStoreContext) {
      return await fn(this.db);
    }
    return await withStoreContext(this.db, this.storeId, fn);
  }
}
