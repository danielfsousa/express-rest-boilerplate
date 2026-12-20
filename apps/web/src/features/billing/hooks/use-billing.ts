import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getGetStoreBillingQueryKey,
  getListBooksQueryKey,
  upgradeStoreBilling,
  useGetStoreBilling,
} from '#/lib/api.ts';
import type { ApiError, GetStoreBilling200 } from '#/lib/api.ts';

export function useStoreBilling(storeSlug: string) {
  return useGetStoreBilling<GetStoreBilling200, ApiError>(storeSlug);
}

export function useUpgradeStore(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => upgradeStoreBilling(storeSlug),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetStoreBillingQueryKey(storeSlug) }),
        queryClient.invalidateQueries({ queryKey: getListBooksQueryKey(storeSlug) }),
      ]);
    },
  });
}
