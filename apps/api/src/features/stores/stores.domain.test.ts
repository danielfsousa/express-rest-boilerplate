import { describe, expect, test } from 'vite-plus/test';
import { normalizeStoreRole, requireStoreOwner } from './stores.domain.ts';

describe('stores.domain', () => {
  test('normalizeStoreRole preserves owner, admin, member and defaults unknown roles to member', () => {
    expect(normalizeStoreRole('owner')).toBe('owner');
    expect(normalizeStoreRole('admin')).toBe('admin');
    expect(normalizeStoreRole('member')).toBe('member');
    expect(normalizeStoreRole('unknown')).toBe('member');
  });

  test('requireStoreOwner allows owner and admin memberships and rejects member', () => {
    expect(requireStoreOwner({ role: 'owner' })).toEqual({ ok: true, role: 'owner' });
    expect(requireStoreOwner({ role: 'admin' })).toEqual({ ok: true, role: 'admin' });
    expect(requireStoreOwner({ role: 'member' })).toMatchObject({
      ok: false,
      code: 'FORBIDDEN',
    });
    expect(requireStoreOwner(undefined)).toMatchObject({
      ok: false,
      code: 'FORBIDDEN',
    });
  });
});
