import { eq } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { subscription } from '../schema/index.ts';

export class SubscriptionsRepository {
  private readonly db: DbExecutor;

  constructor(db: DbExecutor) {
    this.db = db;
  }

  async findByStoreId(storeId: string) {
    const [row] = await this.db
      .select()
      .from(subscription)
      .where(eq(subscription.referenceId, storeId))
      .limit(1);
    return row ?? null;
  }

  async upsertForStore(params: {
    storeId: string;
    plan: string;
    status: string;
    stripeCustomerId?: string | undefined;
    stripeSubscriptionId?: string | undefined;
  }) {
    const existing = await this.findByStoreId(params.storeId);
    if (existing) {
      const patch: Partial<typeof subscription.$inferInsert> = {
        plan: params.plan,
        status: params.status,
      };
      if (params.stripeCustomerId !== undefined) {
        patch.stripeCustomerId = params.stripeCustomerId;
      }
      if (params.stripeSubscriptionId !== undefined) {
        patch.stripeSubscriptionId = params.stripeSubscriptionId;
      }
      await this.db.update(subscription).set(patch).where(eq(subscription.id, existing.id));
      return existing.id;
    }

    const id = crypto.randomUUID();
    await this.db.insert(subscription).values({
      id,
      plan: params.plan,
      referenceId: params.storeId,
      status: params.status,
      stripeCustomerId: params.stripeCustomerId ?? null,
      stripeSubscriptionId: params.stripeSubscriptionId ?? null,
    });
    return id;
  }
}

export function createSubscriptionsRepository(db: DbExecutor): SubscriptionsRepository {
  return new SubscriptionsRepository(db);
}
