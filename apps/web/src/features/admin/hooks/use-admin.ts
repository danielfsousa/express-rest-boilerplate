import type { AdminUpdateStorePlanInput } from '@starter/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getGetAdminOverviewQueryKey,
  updateAdminStorePlan,
  updateAdminUser,
  useGetAdminOverview,
} from '#/lib/api/generated/admin/admin.ts';
import type { GetAdminOverview200 } from '#/lib/api/generated/model/getAdminOverview200.ts';
import type { UpdateAdminUserBody } from '#/lib/api/generated/model/updateAdminUserBody.ts';
import type { ApiError } from '#/lib/api-mutator.ts';
import { authClient } from '#/lib/auth-client.ts';

export const adminKeys = {
  overview: getGetAdminOverviewQueryKey(),
};

export function useAdminOverview() {
  return useGetAdminOverview<GetAdminOverview200, ApiError>();
}

export function useUpdateAdminStorePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ storeSlug, input }: { storeSlug: string; input: AdminUpdateStorePlanInput }) =>
      updateAdminStorePlan(storeSlug, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.overview });
    },
  });
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: UpdateAdminUserBody }) =>
      updateAdminUser(userId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.overview });
    },
  });
}

export function useImpersonateUser() {
  return useMutation({
    mutationFn: async (userId: string) => {
      const result = await authClient.admin.impersonateUser({ userId });
      if (result.error) {
        throw new Error(result.error.message ?? 'Failed to impersonate user');
      }
      return result.data;
    },
  });
}
