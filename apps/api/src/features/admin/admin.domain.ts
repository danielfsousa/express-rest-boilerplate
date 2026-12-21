import { createErrorResponseSchema } from '@starter/contracts';
import type { AdminStoreSummary, AdminUpdateUserInput } from '@starter/contracts';
import { fail } from '#/errors.ts';
import type { DomainFailure, DomainResult } from '#/errors.ts';

export const adminUserValidationErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['admin_self_modification', 'validation_failed'],
});

export const userNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['user_not_found'],
});

export function userNotFoundFailure(userId: string): DomainFailure<'NOT_FOUND'> {
  const message = `User "${userId}" not found`;
  return fail('NOT_FOUND', message, {
    errorCode: 'user_not_found',
    details: [{ field: 'userId', code: 'user_not_found', message }],
  });
}

export function adminSelfModificationFailure(): DomainFailure<'VALIDATION_ERROR'> {
  const message = 'Cannot demote or ban your own admin account';
  return fail('VALIDATION_ERROR', message, {
    errorCode: 'admin_self_modification',
    details: [{ field: 'userId', code: 'admin_self_modification', message }],
  });
}

export function validateAdminUserUpdate(
  actorUserId: string,
  targetUserId: string,
  input: AdminUpdateUserInput,
): DomainResult<{ allowed: true }, 'VALIDATION_ERROR'> {
  if (actorUserId === targetUserId && (input.banned === true || input.role === 'user')) {
    return adminSelfModificationFailure();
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
