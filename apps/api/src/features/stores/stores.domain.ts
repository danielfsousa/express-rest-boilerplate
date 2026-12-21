import { hasStorePermission, isStoreRoleName } from '@starter/auth';
import type { StoreRoleName } from '@starter/auth';
import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export type StoreMemberRole = StoreRoleName;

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
