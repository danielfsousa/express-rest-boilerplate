import { and, eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { storeExports } from '../schema/index.ts';
import { StoreScopedRepository } from './shared.ts';
import type { StoreRepositoryOptions } from './shared.ts';

export type UpdateExportStatusParams =
  | { exportId: string; status: 'processing' | 'failed' }
  | { exportId: string; status: 'completed'; fileKey: string; completedAt: Date };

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
    return inserted;
  }

  async findById(exportId: string) {
    return await this.run((tx) =>
      tx.query.storeExports.findFirst({
        where: { id: exportId, storeId: this.storeId },
      }),
    );
  }

  async list(limit = 25) {
    return await this.run((tx) =>
      tx.query.storeExports.findMany({
        where: { storeId: this.storeId },
        orderBy: { createdAt: 'desc' },
        limit,
      }),
    );
  }

  async updateStatus(params: UpdateExportStatusParams) {
    const patch: Partial<typeof storeExports.$inferInsert> =
      params.status === 'completed'
        ? {
            status: params.status,
            fileKey: params.fileKey,
            completedAt: params.completedAt,
          }
        : {
            status: params.status,
          };
    const [updated] = await this.run((tx) =>
      tx
        .update(storeExports)
        .set(patch)
        .where(and(eq(storeExports.id, params.exportId), eq(storeExports.storeId, this.storeId)))
        .returning(),
    );
    return updated;
  }
}

export function createExportsRepository(
  db: DbExecutor,
  storeId: string,
  options?: StoreRepositoryOptions,
): ExportsRepository {
  return new ExportsRepository(db, storeId, options);
}
