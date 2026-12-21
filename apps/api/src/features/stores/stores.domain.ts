import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';
import { hasStorePermission } from '#/features/auth/permissions.ts';

export type StoreMemberRole = 'owner' | 'staff';

export function normalizeStoreRole(role: string): StoreMemberRole {
  return role === 'owner' ? 'owner' : 'staff';
}

export function requireStoreOwner(
  membership: { role: string } | undefined,
): DomainResult<{ role: 'owner' }, 'FORBIDDEN'> {
  if (!membership || !hasStorePermission(membership.role, { store: ['update'] })) {
    return fail('FORBIDDEN', 'Owner role required');
  }
  return { ok: true, role: 'owner' };
}
