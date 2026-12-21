import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { describe, expect, test } from 'vite-plus/test';
import {
  hasPlatformPermission,
  hasStorePermission,
  platformStatement,
  storeStatement,
} from './permissions.ts';
import type { PlatformPermissionRequest, StorePermissionRequest } from './permissions.ts';

const allStorePermissionChecks: Array<StorePermissionRequest> = [
  ...storeStatement.store.map((action) => ({ store: [action] })),
  ...storeStatement.book.map((action) => ({ book: [action] })),
  ...storeStatement.order.map((action) => ({ order: [action] })),
  ...storeStatement.export.map((action) => ({ export: [action] })),
  ...storeStatement.billing.map((action) => ({ billing: [action] })),
];

const allPlatformPermissionChecks: Array<PlatformPermissionRequest> = [
  ...platformStatement.platformStore.map((action) => ({ platformStore: [action] })),
  ...platformStatement.platformUser.map((action) => ({ platformUser: [action] })),
];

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

  propTest(
    'store RBAC hierarchy is monotonic: owner >= admin >= member for every resource action',
    property(gen.constantFrom(...allStorePermissionChecks), (permission) => {
      const memberAllowed = hasStorePermission('member', permission);
      const adminAllowed = hasStorePermission('admin', permission);
      const ownerAllowed = hasStorePermission('owner', permission);

      if (memberAllowed) {
        expect(adminAllowed).toBe(true);
      }
      if (adminAllowed) {
        expect(ownerAllowed).toBe(true);
      }
    }),
  );

  propTest(
    'platform RBAC hierarchy is monotonic: admin >= user for every platform action',
    property(gen.constantFrom(...allPlatformPermissionChecks), (permission) => {
      const userAllowed = hasPlatformPermission('user', permission);
      const adminAllowed = hasPlatformPermission('admin', permission);
      if (userAllowed) {
        expect(adminAllowed).toBe(true);
      }
    }),
  );
});
