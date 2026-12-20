import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getGetStoreBillingQueryKey,
  upgradeStoreBilling,
  useGetStoreBilling,
} from '#/lib/api/generated/billing/billing.ts';
import { getListBooksQueryKey } from '#/lib/api/generated/books/books.ts';
import type { GetStoreBilling200 } from '#/lib/api/generated/model/getStoreBilling200.ts';
import type { ApiError } from '#/lib/api-mutator.ts';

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
