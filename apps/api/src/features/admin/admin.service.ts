import type {
  AdminOverviewResponse,
  AdminStoreSummary,
  AdminUpdateStorePlanInput,
  AdminUpdateUserInput,
  AdminUserSummary,
} from '@starter/contracts';
import {
  and,
  books,
  eq,
  member,
  orders,
  sql,
  withStoreContext,
  withTransaction,
} from '@starter/db';
import type { Database, organization, user } from '@starter/db';
import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export interface UpdateAdminStorePlanParams {
  db: Database;
  storeSlug: string;
  input: AdminUpdateStorePlanInput;
}

export type UpdateAdminUserResult = DomainResult<
  { user: AdminUserSummary },
  'VALIDATION_ERROR' | 'NOT_FOUND'
>;

export interface UpdateAdminUserParams {
  db: Database;
  actorUserId: string;
  userId: string;
  input: AdminUpdateUserInput;
}

export async function getAdminOverview(db: Database): Promise<AdminOverviewResponse> {
  const storesQuery = db.query.organization.findMany({ orderBy: { createdAt: 'desc' } });
  const usersQuery = db.query.user.findMany({ orderBy: { createdAt: 'desc' } });
  const [storeRows, userRows] = await Promise.all([storesQuery, usersQuery]);

  const [stores, users] = await Promise.all([
    Promise.all(storeRows.map((storeRow) => buildAdminStoreSummary(db, storeRow))),
    Promise.all(userRows.map((userRow) => buildAdminUserSummary(db, userRow))),
  ]);

  const activeProStores = stores.filter((s) => s.plan === 'pro').length;
  const totalOrders = stores.reduce((acc, s) => acc + s.orderCount, 0);
  const totalRevenueCents = stores.reduce((acc, s) => acc + s.revenueCents, 0);

  return {
    totalStores: stores.length,
    activeProStores,
    totalUsers: users.length,
    totalOrders,
    totalRevenueCents,
    stores,
    users,
  };
}

export async function updateAdminStorePlan({
  db,
  storeSlug,
  input,
}: UpdateAdminStorePlanParams): Promise<AdminStoreSummary | null> {
  const storeRow = await withTransaction(db, async (repos) => {
    const found = await repos.stores.findBySlug(storeSlug);
    if (!found) {
      return null;
    }

    await repos.subscriptions.upsertForStore({
      storeId: found.id,
      plan: input.plan,
      status: input.status,
    });

    return found;
  });

  if (!storeRow) {
    return null;
  }

  return await buildAdminStoreSummary(db, storeRow);
}

export async function updateAdminUser({
  db,
  actorUserId,
  userId,
  input,
}: UpdateAdminUserParams): Promise<UpdateAdminUserResult> {
  if (actorUserId === userId && (input.banned === true || input.role === 'user')) {
    return fail('VALIDATION_ERROR', 'Cannot demote or ban your own admin account');
  }

  const updated = await withTransaction(db, async (repos) => {
    const existing = await repos.users.findById(userId);
    if (!existing) {
      return null;
    }

    const patch: Partial<typeof user.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.role !== undefined) {
      patch.role = input.role;
    }
    if (input.banned !== undefined) {
      patch.banned = input.banned;
      if (!input.banned) {
        patch.banReason = null;
        patch.banExpires = null;
      }
    }
    if (input.banReason !== undefined) {
      patch.banReason = input.banReason;
    }

    const row = await repos.users.updateById(userId, patch);
    if (!row) {
      return null;
    }

    if (input.banned === true) {
      await repos.users.deleteSessionsForUser(userId);
    }

    return row;
  });

  if (!updated) {
    return fail('NOT_FOUND', 'User not found');
  }

  return { ok: true, user: await buildAdminUserSummary(db, updated) };
}

async function buildAdminStoreSummary(
  db: Database,
  storeRow: typeof organization.$inferSelect,
): Promise<AdminStoreSummary> {
  const subscriptionQuery = db.query.subscription.findFirst({
    where: { referenceId: storeRow.id },
  });
  const memberCountQuery = db
    .select({ count: sql<number>`count(*)::int` })
    .from(member)
    .where(eq(member.organizationId, storeRow.id));
  const tenantMetricsQuery = fetchStoreTenantMetrics(db, storeRow.id);

  const [subRow, [memberCountRow], tenantMetrics] = await Promise.all([
    subscriptionQuery,
    memberCountQuery,
    tenantMetricsQuery,
  ]);

  const isProActive =
    subRow && subRow.plan === 'pro' && (subRow.status === 'active' || subRow.status === 'trialing');

  return {
    id: storeRow.id,
    slug: storeRow.slug,
    name: storeRow.name,
    plan: isProActive ? 'pro' : 'free',
    subscriptionStatus: subRow?.status ?? 'active',
    memberCount: memberCountRow?.count ?? 0,
    publishedBookCount: tenantMetrics.publishedBookCount,
    orderCount: tenantMetrics.orderCount,
    revenueCents: tenantMetrics.revenueCents,
    createdAt: storeRow.createdAt.toISOString(),
  };
}

async function fetchStoreTenantMetrics(db: Database, storeId: string) {
  return await withStoreContext(db, storeId, async (tx) => {
    const publishedBooksQuery = tx
      .select({ count: sql<number>`count(*)::int` })
      .from(books)
      .where(and(eq(books.storeId, storeId), eq(books.published, true)));

    const orderMetricsQuery = tx
      .select({
        count: sql<number>`count(*)::int`,
        revenueCents: sql<number>`coalesce(sum(case when ${orders.status} in ('paid', 'fulfilled') then ${orders.totalCents} else 0 end), 0)::int`,
      })
      .from(orders)
      .where(eq(orders.storeId, storeId));

    const [[bookRow], [orderRow]] = await Promise.all([publishedBooksQuery, orderMetricsQuery]);

    return {
      publishedBookCount: bookRow?.count ?? 0,
      orderCount: orderRow?.count ?? 0,
      revenueCents: orderRow?.revenueCents ?? 0,
    };
  });
}

async function buildAdminUserSummary(
  db: Database,
  userRow: typeof user.$inferSelect,
): Promise<AdminUserSummary> {
  const [storeCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(member)
    .where(eq(member.userId, userRow.id));

  return {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role === 'admin' ? 'admin' : 'user',
    banned: userRow.banned,
    banReason: userRow.banReason ?? null,
    storeCount: storeCountRow?.count ?? 0,
    createdAt: userRow.createdAt.toISOString(),
  };
}
