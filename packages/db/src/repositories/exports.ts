import { and, desc, eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { storeExports } from '../schema/index.ts';
import { StoreScopedRepository } from './shared.ts';
import type { StoreRepositoryOptions } from './shared.ts';

export class ExportsRepository extends StoreScopedRepository {
  async create(requestedByUserId: string) {
    const [inserted] = await this.run((tx) =>
      tx
        .insert(storeExports)
        .values({
          storeId: this.storeId,
          requestedByUserId,
          status: 'queued',
        })
        .returning(),
    );
    return inserted ?? null;
  }

  async findById(exportId: string) {
    const [row] = await this.run((tx) =>
      tx
        .select()
        .from(storeExports)
        .where(and(eq(storeExports.id, exportId), eq(storeExports.storeId, this.storeId)))
        .limit(1),
    );
    return row ?? null;
  }

  async list(limit = 25) {
    return await this.run((tx) =>
      tx
        .select()
        .from(storeExports)
        .where(eq(storeExports.storeId, this.storeId))
        .orderBy(desc(storeExports.createdAt))
        .limit(limit),
    );
  }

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
    const [updated] = await this.run((tx) =>
      tx
        .update(storeExports)
        .set(patch)
        .where(and(eq(storeExports.id, params.exportId), eq(storeExports.storeId, this.storeId)))
        .returning(),
    );
    return updated ?? null;
  }
}

export function createExportsRepository(
  db: DbExecutor,
  storeId: string,
  options?: StoreRepositoryOptions,
): ExportsRepository {
  return new ExportsRepository(db, storeId, options);
}
