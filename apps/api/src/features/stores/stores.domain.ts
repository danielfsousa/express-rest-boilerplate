import { hasStorePermission, isStoreRoleName } from '@starter/auth';
import type { StoreRoleName } from '@starter/auth';
import type { ErrorResponse } from '@starter/contracts';
import { fail, formatErrorResponse } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export type StoreMemberRole = StoreRoleName;

export interface StoreEventMap {
  'store.plan_changed': {
    storeId: string;
    plan: 'free' | 'pro';
    status: string;
  };
}

export function storeNotFoundError(storeSlug: string): ErrorResponse {
  const message = `Store "${storeSlug}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'store_not_found',
    message,
    details: [{ field: 'storeSlug', code: 'store_not_found', message }],
  });
}

export function normalizeStoreRole(role: string): StoreMemberRole {
  return isStoreRoleName(role) ? role : 'member';
}

export function requireStoreOwner(
  membership: { role: string } | undefined,
): DomainResult<{ role: 'owner' | 'admin' }, 'FORBIDDEN'> {
  if (!membership || !hasStorePermission(membership.role, { store: ['update'] })) {
    return fail('FORBIDDEN', 'Owner or admin role required');
  }
  return { ok: true, role: membership.role === 'admin' ? 'admin' : 'owner' };
}
