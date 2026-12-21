import { describe, expect, test } from 'vite-plus/test';
import { hasPlatformPermission, hasStorePermission } from './permissions.ts';

describe('Better Auth RBAC permissions', () => {
  test('store owner has full store, catalog, order, export, and billing permissions', () => {
    expect(hasStorePermission('owner', { store: ['update', 'delete'] })).toBe(true);
    expect(hasStorePermission('owner', { book: ['create', 'update', 'delete'] })).toBe(true);
    expect(hasStorePermission('owner', { billing: ['read', 'manage'] })).toBe(true);
    expect(hasStorePermission('owner', { export: ['read', 'create'] })).toBe(true);
  });

  test('store staff can manage catalog, orders, and exports but cannot update store settings, delete books, or manage billing', () => {
    expect(hasStorePermission('staff', { book: ['read', 'create', 'update'] })).toBe(true);
    expect(hasStorePermission('staff', { order: ['read', 'update'] })).toBe(true);
    expect(hasStorePermission('staff', { export: ['read', 'create'] })).toBe(true);
    expect(hasStorePermission('staff', { billing: ['read'] })).toBe(true);

    expect(hasStorePermission('staff', { store: ['update'] })).toBe(false);
    expect(hasStorePermission('staff', { book: ['delete'] })).toBe(false);
    expect(hasStorePermission('staff', { billing: ['manage'] })).toBe(false);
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
