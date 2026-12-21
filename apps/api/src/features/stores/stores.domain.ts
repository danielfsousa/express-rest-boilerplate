import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export type StoreMemberRole = 'owner' | 'staff';

export function normalizeStoreRole(role: string): StoreMemberRole {
  return role === 'owner' ? 'owner' : 'staff';
}

export function requireStoreOwner(
  membership: { role: string } | undefined,
): DomainResult<{ role: 'owner' }, 'FORBIDDEN'> {
  if (!membership || membership.role !== 'owner') {
    return fail('FORBIDDEN', 'Owner role required');
  }
  return { ok: true, role: 'owner' };
}
