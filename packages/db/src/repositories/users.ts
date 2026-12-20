import { eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { session, user } from '../schema/index.ts';

export function createUsersRepository(db: DbExecutor) {
  return {
    async findById(userId: string) {
      const [row] = await db.select().from(user).where(eq(user.id, userId)).limit(1);
      return row ?? null;
    },

    async updateById(userId: string, patch: Partial<typeof user.$inferInsert>) {
      const [updated] = await db.update(user).set(patch).where(eq(user.id, userId)).returning();
      return updated ?? null;
    },

    async deleteSessionsForUser(userId: string) {
      await db.delete(session).where(eq(session.userId, userId));
    },
  };
}
