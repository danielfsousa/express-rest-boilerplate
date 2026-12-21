import { hasStorePermission, isStoreRoleName } from '@starter/auth';
import type { StoreRoleName } from '@starter/auth';
import { createErrorResponseSchema } from '@starter/contracts';
import type { ErrorResponse } from '@starter/contracts';
import { fail, toErrorResponse } from '#/errors.ts';
import type { DomainFailure, DomainResult } from '#/errors.ts';

export type StoreMemberRole = StoreRoleName;

export interface StoreEventMap {
  'store.plan_changed': {
    storeId: string;
    plan: 'free' | 'pro';
    status: string;
  };
}

export const storeConflictErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_slug_taken', 'store_creation_failed'],
});

export const storeRoleRequiredErrorSchema = createErrorResponseSchema({
  type: 'authorization_error',
  codes: ['store_role_required'],
});

export function storeNotFoundFailure(storeSlug: string): DomainFailure<'NOT_FOUND'> {
  const message = `Store "${storeSlug}" not found`;
  return fail('NOT_FOUND', message, {
    errorCode: 'store_not_found',
    details: [{ field: 'storeSlug', code: 'store_not_found', message }],
  });
}

export function storeNotFoundError(storeSlug: string): ErrorResponse {
  return toErrorResponse(storeNotFoundFailure(storeSlug));
}

export function storeSlugTakenFailure(storeSlug: string): DomainFailure<'CONFLICT'> {
  const message = `Store slug "${storeSlug}" is already taken`;
  return fail('CONFLICT', message, {
    errorCode: 'store_slug_taken',
    details: [{ field: 'slug', code: 'store_slug_taken', message }],
  });
}

export function storeCreationFailedFailure(): DomainFailure<'CONFLICT'> {
  return fail('CONFLICT', 'Failed to create store', { errorCode: 'store_creation_failed' });
}

export function storeRoleRequiredFailure(): DomainFailure<'FORBIDDEN'> {
  return fail('FORBIDDEN', 'Owner or admin role required', { errorCode: 'store_role_required' });
}

export function normalizeStoreRole(role: string): StoreMemberRole {
  return isStoreRoleName(role) ? role : 'member';
}

export function requireStoreOwner(
  membership: { role: string } | undefined,
): DomainResult<{ role: 'owner' | 'admin' }, 'FORBIDDEN'> {
  if (!membership || !hasStorePermission(membership.role, { store: ['update'] })) {
    return storeRoleRequiredFailure();
  }
  return { ok: true, role: membership.role === 'admin' ? 'admin' : 'owner' };
}
