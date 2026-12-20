import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createBooksExport,
  getListStoreExportsQueryKey,
  useListStoreExports,
} from '#/lib/api/generated/exports/exports.ts';
import type { ListStoreExports200 } from '#/lib/api/generated/model/listStoreExports200.ts';
import type { ApiError } from '#/lib/api-mutator.ts';

export function useStoreExports(storeSlug: string) {
  return useListStoreExports<ListStoreExports200, ApiError>(storeSlug, {
    query: {
      refetchInterval: (query) => {
        const exportsList = query.state.data?.items;
        const hasPending = exportsList?.some(
          (item) => item.status === 'queued' || item.status === 'processing',
        );
        return hasPending ? 1500 : false;
      },
    },
  });
}

export function useCreateBooksExport(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => createBooksExport(storeSlug),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: getListStoreExportsQueryKey(storeSlug) });
    },
  });
}
