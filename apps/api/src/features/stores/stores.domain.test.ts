import { describe, expect, test } from 'vite-plus/test';
import { normalizeStoreRole, requireStoreOwner } from './stores.domain.ts';

describe('stores.domain', () => {
  test('normalizeStoreRole preserves owner and defaults others to staff', () => {
    expect(normalizeStoreRole('owner')).toBe('owner');
    expect(normalizeStoreRole('member')).toBe('staff');
    expect(normalizeStoreRole('staff')).toBe('staff');
  });

  test('requireStoreOwner allows only owner memberships', () => {
    expect(requireStoreOwner({ role: 'owner' })).toEqual({ ok: true, role: 'owner' });
    expect(requireStoreOwner({ role: 'staff' })).toMatchObject({
      ok: false,
      code: 'FORBIDDEN',
    });
    expect(requireStoreOwner(undefined)).toMatchObject({
      ok: false,
      code: 'FORBIDDEN',
    });
  });
});
