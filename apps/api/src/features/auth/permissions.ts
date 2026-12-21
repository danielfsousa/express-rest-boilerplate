import { createAccessControl } from 'better-auth/plugins/access';
import {
  adminAc as platformAdminAc,
  defaultStatements as platformDefaultStatements,
  userAc as platformUserAc,
} from 'better-auth/plugins/admin/access';
import {
  adminAc as orgAdminAc,
  defaultStatements as orgDefaultStatements,
  memberAc as orgMemberAc,
  ownerAc as orgOwnerAc,
} from 'better-auth/plugins/organization/access';

/**
 * Store-scoped (Organization) RBAC statements and roles backed by Better Auth's
 * `createAccessControl`. Shared between `apps/api` and `apps/web`.
 */
export const storeStatement = {
  ...orgDefaultStatements,
  store: ['read', 'update', 'delete'],
  book: ['read', 'create', 'update', 'delete'],
  order: ['read', 'update'],
  export: ['read', 'create'],
  billing: ['read', 'manage'],
} as const;

export const storeAccessControl = createAccessControl(storeStatement);

export const storeRoles = {
  owner: storeAccessControl.newRole({
    ...orgOwnerAc.statements,
    store: ['read', 'update', 'delete'],
    book: ['read', 'create', 'update', 'delete'],
    order: ['read', 'update'],
    export: ['read', 'create'],
    billing: ['read', 'manage'],
  }),
  admin: storeAccessControl.newRole({
    ...orgAdminAc.statements,
    store: ['read', 'update'],
    book: ['read', 'create', 'update', 'delete'],
    order: ['read', 'update'],
    export: ['read', 'create'],
    billing: ['read'],
  }),
  staff: storeAccessControl.newRole({
    ...orgMemberAc.statements,
    store: ['read'],
    book: ['read', 'create', 'update'],
    order: ['read', 'update'],
    export: ['read', 'create'],
    billing: ['read'],
  }),
  member: storeAccessControl.newRole({
    ...orgMemberAc.statements,
    store: ['read'],
    book: ['read', 'create', 'update'],
    order: ['read', 'update'],
    export: ['read', 'create'],
    billing: ['read'],
  }),
} as const;

export type StoreRoleName = keyof typeof storeRoles;
export type StorePermissionRequest = {
  [K in keyof typeof storeStatement]?: Array<(typeof storeStatement)[K][number]>;
};

/**
 * Platform-scoped (Admin) RBAC statements and roles backed by Better Auth's
 * `createAccessControl`. Shared between `apps/api` and `apps/web`.
 */
export const platformStatement = {
  ...platformDefaultStatements,
  platformStore: ['read', 'managePlan'],
  platformUser: ['read', 'manage', 'impersonate'],
} as const;

export const platformAccessControl = createAccessControl(platformStatement);

export const platformRoles = {
  admin: platformAccessControl.newRole({
    ...platformAdminAc.statements,
    platformStore: ['read', 'managePlan'],
    platformUser: ['read', 'manage', 'impersonate'],
  }),
  user: platformAccessControl.newRole({
    ...platformUserAc.statements,
  }),
} as const;

export type PlatformRoleName = keyof typeof platformRoles;
export type PlatformPermissionRequest = {
  [K in keyof typeof platformStatement]?: Array<(typeof platformStatement)[K][number]>;
};

export function isStoreRoleName(value: string): value is StoreRoleName {
  return value in storeRoles;
}

export function isPlatformRoleName(value: string): value is PlatformRoleName {
  return value in platformRoles;
}

export function hasStorePermission(
  role: string | null | undefined,
  permissions: StorePermissionRequest,
): boolean {
  if (!role || !isStoreRoleName(role)) {
    return false;
  }
  return storeRoles[role].authorize(permissions).success;
}

export function hasPlatformPermission(
  role: string | null | undefined,
  permissions: PlatformPermissionRequest,
): boolean {
  if (!role || !isPlatformRoleName(role)) {
    return false;
  }
  return platformRoles[role].authorize(permissions).success;
}
