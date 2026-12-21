import { and, eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { member, organization, user } from '../schema/index.ts';
import { DEFAULT_STORE_ID, ensureDefaultStore } from '../seed.ts';

export class StoresRepository {
  private readonly db: DbExecutor;

  constructor(db: DbExecutor) {
    this.db = db;
  }

  async findBySlug(slug: string) {
    return await this.db.query.organization.findFirst({ where: { slug } });
  }

  async findById(storeId: string) {
    return await this.db.query.organization.findFirst({ where: { id: storeId } });
  }

  async findDefaultStore() {
    await ensureDefaultStore(this.db);
    return await this.db.query.organization.findFirst({ where: { id: DEFAULT_STORE_ID } });
  }

  async findMembership(storeId: string, userId: string) {
    return await this.db.query.member.findFirst({
      where: { organizationId: storeId, userId },
    });
  }

  async listForUser(userId: string) {
    return await this.db
      .select({
        store: organization,
        role: member.role,
      })
      .from(member)
      .innerJoin(organization, eq(member.organizationId, organization.id))
      .where(eq(member.userId, userId));
  }

  async listOwnerEmails(storeId: string) {
    return await this.db
      .select({ email: user.email })
      .from(member)
      .innerJoin(user, eq(member.userId, user.id))
      .where(and(eq(member.organizationId, storeId), eq(member.role, 'owner')));
  }

  async createWithOwner(params: {
    storeId: string;
    memberId: string;
    userId: string;
    name: string;
    slug: string;
    metadata: string;
  }) {
    return await this.db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(organization)
        .values({
          id: params.storeId,
          name: params.name,
          slug: params.slug,
          metadata: params.metadata,
        })
        .returning();

      await tx.insert(member).values({
        id: params.memberId,
        organizationId: params.storeId,
        userId: params.userId,
        role: 'owner',
      });

      return inserted;
    });
  }

  async updateById(storeId: string, patch: Partial<typeof organization.$inferInsert>) {
    const [updated] = await this.db
      .update(organization)
      .set(patch)
      .where(eq(organization.id, storeId))
      .returning();
    return updated;
  }
}

export function createStoresRepository(db: DbExecutor): StoresRepository {
  return new StoresRepository(db);
}
