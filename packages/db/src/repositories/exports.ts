import { and, desc, eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { storeExports } from '../schema/index.ts';
import { runInStore } from './shared.ts';
import type { StoreRepositoryOptions } from './shared.ts';

export function createExportsRepository(
  db: DbExecutor,
  storeId: string,
  options?: StoreRepositoryOptions,
) {
  const inStoreContext = options?.inStoreContext ?? false;

  return {
    async create(requestedByUserId: string) {
      const [inserted] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .insert(storeExports)
            .values({
              storeId,
              requestedByUserId,
              status: 'queued',
            })
            .returning(),
      });
      return inserted ?? null;
    },

    async findById(exportId: string) {
      const [row] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select()
            .from(storeExports)
            .where(and(eq(storeExports.id, exportId), eq(storeExports.storeId, storeId)))
            .limit(1),
      });
      return row ?? null;
    },

    async list(limit = 25) {
      return await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select()
            .from(storeExports)
            .where(eq(storeExports.storeId, storeId))
            .orderBy(desc(storeExports.createdAt))
            .limit(limit),
      });
    },

    async updateStatus(params: {
      exportId: string;
      status: string;
      fileKey?: string | null | undefined;
      completedAt?: Date | null | undefined;
    }) {
      const patch: Partial<typeof storeExports.$inferInsert> = {
        status: params.status,
      };
      if (params.fileKey !== undefined) {
        patch.fileKey = params.fileKey;
      }
      if (params.completedAt !== undefined) {
        patch.completedAt = params.completedAt;
      }
      const [updated] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .update(storeExports)
            .set(patch)
            .where(and(eq(storeExports.id, params.exportId), eq(storeExports.storeId, storeId)))
            .returning(),
      });
      return updated ?? null;
    },
  };
}
