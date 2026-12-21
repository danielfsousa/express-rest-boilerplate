import type { AdminStoreSummary, AdminUpdateUserInput } from '@starter/contracts';
import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export function validateAdminUserUpdate(
  actorUserId: string,
  targetUserId: string,
  input: AdminUpdateUserInput,
): DomainResult<{ allowed: true }, 'VALIDATION_ERROR'> {
  if (actorUserId === targetUserId && (input.banned === true || input.role === 'user')) {
    return fail('VALIDATION_ERROR', 'Cannot demote or ban your own admin account');
  }
  return { ok: true, allowed: true };
}

export function aggregateAdminOverviewMetrics(
  stores: ReadonlyArray<Pick<AdminStoreSummary, 'plan' | 'orderCount' | 'revenueCents'>>,
  totalUsers: number,
) {
  return {
    totalStores: stores.length,
    activeProStores: stores.filter((store) => store.plan === 'pro').length,
    totalUsers,
    totalOrders: stores.reduce((acc, store) => acc + store.orderCount, 0),
    totalRevenueCents: stores.reduce((acc, store) => acc + store.revenueCents, 0),
  };
}
