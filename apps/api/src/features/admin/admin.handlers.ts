import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { formatErrorResponse, toHttpStatus } from '#/errors.ts';
import { storeNotFoundError } from '#/features/stores/stores.errors.ts';
import { createRequireAdminMiddleware } from '#/middleware/store-context.ts';
import { defineApiRoute } from '#/openapi.ts';
import {
  getAdminOverviewRoute,
  updateAdminStorePlanRoute,
  updateAdminUserRoute,
} from './admin.routes.ts';
import { getAdminOverview, updateAdminStorePlan, updateAdminUser } from './admin.service.ts';

export function createAdminRouter({ db, auth }: AppContainer) {
  const requireReadPlatformStores = createRequireAdminMiddleware(auth, {
    platformStore: ['read'],
  });
  const requireManageStorePlan = createRequireAdminMiddleware(auth, {
    platformStore: ['managePlan'],
  });
  const requireManageUsers = createRequireAdminMiddleware(auth, {
    platformUser: ['manage'],
  });

  return new OpenAPIHono().openapiRoutes([
    defineApiRoute({
      route: getAdminOverviewRoute,
      middleware: requireReadPlatformStores,
      async handler() {
        return await getAdminOverview(db);
      },
    }),
    defineApiRoute({
      route: updateAdminStorePlanRoute,
      middleware: requireManageStorePlan,
      async handler(c, { param, json }) {
        const summary = await updateAdminStorePlan({
          db,
          storeSlug: param.storeSlug,
          input: json,
        });
        if (!summary) {
          c.status(404);
          return storeNotFoundError(param.storeSlug);
        }

        return summary;
      },
    }),
    defineApiRoute({
      route: updateAdminUserRoute,
      middleware: requireManageUsers,
      async handler(c, { param, json }) {
        const result = await updateAdminUser({
          db,
          actorUserId: c.get('user').id,
          userId: param.userId,
          input: json,
        });
        if (!result.ok) {
          c.status(toHttpStatus(result.code));
          return formatErrorResponse({ code: result.code, message: result.message });
        }

        return result.user;
      },
    }),
  ]);
}
