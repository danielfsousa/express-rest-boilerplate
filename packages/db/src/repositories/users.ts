import { eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { session, user } from '../schema/index.ts';

export class UsersRepository {
  private readonly db: DbExecutor;

  constructor(db: DbExecutor) {
    this.db = db;
  }

  async findById(userId: string) {
    const [row] = await this.db.select().from(user).where(eq(user.id, userId)).limit(1);
    return row ?? null;
  }

  async updateById(userId: string, patch: Partial<typeof user.$inferInsert>) {
    const [updated] = await this.db.update(user).set(patch).where(eq(user.id, userId)).returning();
    return updated ?? null;
  }

  async deleteSessionsForUser(userId: string) {
    await this.db.delete(session).where(eq(session.userId, userId));
  }
}

export function createUsersRepository(db: DbExecutor): UsersRepository {
  return new UsersRepository(db);
}
