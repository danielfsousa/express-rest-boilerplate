import { hasPlatformPermission, hasStorePermission } from '@starter/auth';
import type { PlatformPermissionRequest, StorePermissionRequest } from '@starter/auth';
import { storeMetadataSchema } from '@starter/contracts';
import type { StoreMetadata } from '@starter/contracts';
import { createStoresRepository } from '@starter/db';
import type { Database } from '@starter/db';
import { defineMiddleware } from 'hono/handler';
import { fail, formatErrorResponse, toHttpStatus } from '../errors.ts';
import type { DomainResult } from '../errors.ts';
import { getSessionUser } from '../features/auth/auth.service.ts';
import type { AuthInstance } from '../features/auth/auth.service.ts';

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

export interface AuthVariables {
  user: SessionUser;
}

export interface MerchantStoreVariables extends AuthVariables {
  store: ResolvedStoreContext;
}

export interface ResolvedStoreContext {
  id: string;
  slug: string;
  name: string;
  lowStockThreshold: number;
  isMember: boolean;
  memberRole: string | null;
}

export function parseStoreMetadata(raw: string | null): StoreMetadata {
  if (!raw) {
    return { lowStockThreshold: 5 };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return storeMetadataSchema.parse(parsed);
  } catch {
    return { lowStockThreshold: 5 };
  }
}

export type ResolveAuthUserResult = DomainResult<{ user: SessionUser }, 'UNAUTHORIZED'>;

export async function resolveAuthenticatedUser(
  auth: AuthInstance,
  headers: Headers,
): Promise<ResolveAuthUserResult> {
  const user = await getSessionUser(auth, headers);
  if (!user) {
    return fail('UNAUTHORIZED', 'Authentication required');
  }
  return { ok: true, user };
}

export type ResolvePlatformAdminResult = DomainResult<
  { user: SessionUser },
  'UNAUTHORIZED' | 'FORBIDDEN'
>;

export async function resolvePlatformAdmin(
  auth: AuthInstance,
  headers: Headers,
  permissions: PlatformPermissionRequest = { platformStore: ['read'] },
): Promise<ResolvePlatformAdminResult> {
  const authResult = await resolveAuthenticatedUser(auth, headers);
  if (!authResult.ok) {
    return authResult;
  }
  if (!hasPlatformPermission(authResult.user.role, permissions)) {
    return fail('FORBIDDEN', 'Admin role required');
  }
  return authResult;
}

export interface ResolveStoreContextParams {
  db: Database;
  storeSlug: string;
  userId: string | null;
}

export async function resolveStoreContext({
  db,
  storeSlug,
  userId,
}: ResolveStoreContextParams): Promise<ResolvedStoreContext | null> {
  const storesRepo = createStoresRepository(db);
  const store = await storesRepo.findBySlug(storeSlug);

  if (!store) {
    return null;
  }

  const metadata = parseStoreMetadata(store.metadata);

  if (!userId) {
    return {
      id: store.id,
      slug: store.slug,
      name: store.name,
      lowStockThreshold: metadata.lowStockThreshold,
      isMember: false,
      memberRole: null,
    };
  }

  const membership = await storesRepo.findMembership(store.id, userId);

  return {
    id: store.id,
    slug: store.slug,
    name: store.name,
    lowStockThreshold: metadata.lowStockThreshold,
    isMember: membership !== undefined,
    memberRole: membership?.role ?? null,
  };
}

export interface ResolveMerchantStoreParams {
  db: Database;
  auth: AuthInstance;
  headers: Headers;
  storeSlug: string;
  permissions?: StorePermissionRequest | undefined;
}

export type ResolveMerchantStoreResult = DomainResult<
  { user: SessionUser; store: ResolvedStoreContext },
  'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND'
>;

export async function resolveMerchantStore({
  db,
  auth,
  headers,
  storeSlug,
  permissions,
}: ResolveMerchantStoreParams): Promise<ResolveMerchantStoreResult> {
  const authResult = await resolveAuthenticatedUser(auth, headers);
  if (!authResult.ok) {
    return authResult;
  }
  const { user } = authResult;

  const store = await resolveStoreContext({
    db,
    storeSlug,
    userId: user.id,
  });
  if (!store) {
    return fail('NOT_FOUND', 'Store not found');
  }
  const isPlatformAdmin = hasPlatformPermission(user.role, { platformStore: ['read'] });
  if (!store.isMember && !isPlatformAdmin) {
    return fail('FORBIDDEN', 'Store membership required');
  }
  if (permissions && !isPlatformAdmin && !hasStorePermission(store.memberRole, permissions)) {
    return fail('FORBIDDEN', 'Insufficient store permissions');
  }

  return { ok: true, user, store };
}

export interface ResolvePublicStoreParams {
  db: Database;
  auth?: AuthInstance | undefined;
  headers?: Headers | undefined;
  storeSlug: string;
}

export async function resolvePublicStore({
  db,
  auth,
  headers,
  storeSlug,
}: ResolvePublicStoreParams): Promise<ResolvedStoreContext | null> {
  const user = auth && headers ? await getSessionUser(auth, headers) : null;
  return resolveStoreContext({
    db,
    storeSlug,
    userId: user?.id ?? null,
  });
}

export function createRequireAuthMiddleware(auth: AuthInstance) {
  return defineMiddleware<{ Variables: AuthVariables }>(async (c, next) => {
    const authResult = await resolveAuthenticatedUser(auth, c.req.raw.headers);
    if (!authResult.ok) {
      return c.json(
        formatErrorResponse({ code: authResult.code, message: authResult.message }),
        toHttpStatus(authResult.code),
      );
    }
    c.set('user', authResult.user);
    await next();
  });
}

export function createRequireAdminMiddleware(
  auth: AuthInstance,
  permissions?: PlatformPermissionRequest,
) {
  return defineMiddleware<{ Variables: AuthVariables }>(async (c, next) => {
    const adminResult = await resolvePlatformAdmin(auth, c.req.raw.headers, permissions);
    if (!adminResult.ok) {
      return c.json(
        formatErrorResponse({ code: adminResult.code, message: adminResult.message }),
        toHttpStatus(adminResult.code),
      );
    }
    c.set('user', adminResult.user);
    await next();
  });
}

export interface CreateRequireMerchantStoreMiddlewareOptions {
  db: Database;
  auth: AuthInstance;
  permissions?: StorePermissionRequest | undefined;
}

export function createRequireMerchantStoreMiddleware({
  db,
  auth,
  permissions,
}: CreateRequireMerchantStoreMiddlewareOptions) {
  return defineMiddleware<{ Variables: MerchantStoreVariables }>(async (c, next) => {
    const storeSlug = c.req.param('storeSlug');
    if (!storeSlug) {
      return c.json(formatErrorResponse({ code: 'NOT_FOUND', message: 'Store not found' }), 404);
    }
    const ctx = await resolveMerchantStore({
      db,
      auth,
      headers: c.req.raw.headers,
      storeSlug,
      permissions,
    });
    if (!ctx.ok) {
      return c.json(
        formatErrorResponse({ code: ctx.code, message: ctx.message }),
        toHttpStatus(ctx.code),
      );
    }
    c.set('user', ctx.user);
    c.set('store', ctx.store);
    await next();
  });
}
