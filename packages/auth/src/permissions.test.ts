import { describe, expect, test } from 'vite-plus/test';
import { hasPlatformPermission, hasStorePermission } from './permissions.ts';

describe('Better Auth RBAC permissions', () => {
  test('store owner has full store, catalog, order, export, and billing permissions', () => {
    expect(hasStorePermission('owner', { store: ['update', 'delete'] })).toBe(true);
    expect(hasStorePermission('owner', { book: ['create', 'update', 'delete'] })).toBe(true);
    expect(hasStorePermission('owner', { billing: ['read', 'manage'] })).toBe(true);
    expect(hasStorePermission('owner', { export: ['read', 'create'] })).toBe(true);
  });

  test('store admin can update store settings and delete books but cannot delete store or manage billing', () => {
    expect(hasStorePermission('admin', { store: ['read', 'update'] })).toBe(true);
    expect(hasStorePermission('admin', { book: ['delete'] })).toBe(true);
    expect(hasStorePermission('admin', { billing: ['read'] })).toBe(true);

    expect(hasStorePermission('admin', { store: ['delete'] })).toBe(false);
    expect(hasStorePermission('admin', { billing: ['manage'] })).toBe(false);
  });

  test('store member can manage catalog, orders, and exports but cannot update store settings, delete books, or manage billing', () => {
    expect(hasStorePermission('member', { book: ['read', 'create', 'update'] })).toBe(true);
    expect(hasStorePermission('member', { order: ['read', 'update'] })).toBe(true);
    expect(hasStorePermission('member', { export: ['read', 'create'] })).toBe(true);
    expect(hasStorePermission('member', { billing: ['read'] })).toBe(true);

    expect(hasStorePermission('member', { store: ['update'] })).toBe(false);
    expect(hasStorePermission('member', { book: ['delete'] })).toBe(false);
    expect(hasStorePermission('member', { billing: ['manage'] })).toBe(false);
  });

  test('unknown or missing roles are denied store and platform permissions', () => {
    expect(hasStorePermission(null, { book: ['read'] })).toBe(false);
    expect(hasStorePermission('guest', { book: ['read'] })).toBe(false);
    expect(hasPlatformPermission(undefined, { platformStore: ['read'] })).toBe(false);
    expect(hasPlatformPermission('user', { platformStore: ['read'] })).toBe(false);
  });

  test('platform admin has platformStore and platformUser permissions', () => {
    expect(hasPlatformPermission('admin', { platformStore: ['read', 'managePlan'] })).toBe(true);
    expect(
      hasPlatformPermission('admin', { platformUser: ['read', 'manage', 'impersonate'] }),
    ).toBe(true);
  });
});
