import { and, eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { member, organization, user } from '../schema/index.ts';
import { DEFAULT_STORE_ID, ensureDefaultStore } from '../seed.ts';

export function createStoresRepository(db: DbExecutor) {
  return {
    async findBySlug(slug: string) {
      const [row] = await db
        .select()
        .from(organization)
        .where(eq(organization.slug, slug))
        .limit(1);
      return row ?? null;
    },

    async findById(storeId: string) {
      const [row] = await db
        .select()
        .from(organization)
        .where(eq(organization.id, storeId))
        .limit(1);
      return row ?? null;
    },

    async findDefaultStore() {
      await ensureDefaultStore(db);
      const [row] = await db
        .select()
        .from(organization)
        .where(eq(organization.id, DEFAULT_STORE_ID))
        .limit(1);
      return row ?? null;
    },

    async findMembership(storeId: string, userId: string) {
      const [row] = await db
        .select()
        .from(member)
        .where(and(eq(member.organizationId, storeId), eq(member.userId, userId)))
        .limit(1);
      return row ?? null;
    },

    async listForUser(userId: string) {
      return await db
        .select({
          store: organization,
          role: member.role,
        })
        .from(member)
        .innerJoin(organization, eq(member.organizationId, organization.id))
        .where(eq(member.userId, userId));
    },

    async listOwnerEmails(storeId: string) {
      return await db
        .select({ email: user.email })
        .from(member)
        .innerJoin(user, eq(member.userId, user.id))
        .where(and(eq(member.organizationId, storeId), eq(member.role, 'owner')));
    },

    async createWithOwner(params: {
      storeId: string;
      memberId: string;
      userId: string;
      name: string;
      slug: string;
      metadata: string;
    }) {
      return await db.transaction(async (tx) => {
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

        return inserted ?? null;
      });
    },

    async updateById(storeId: string, patch: Partial<typeof organization.$inferInsert>) {
      const [updated] = await db
        .update(organization)
        .set(patch)
        .where(eq(organization.id, storeId))
        .returning();
      return updated ?? null;
    },
  };
}
