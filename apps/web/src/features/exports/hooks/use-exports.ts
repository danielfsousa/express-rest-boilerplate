import { isPendingStoreExportStatus } from '@starter/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createBooksExport, getListStoreExportsQueryKey, useListStoreExports } from '#/lib/api.ts';
import type { ApiError, ListStoreExports200 } from '#/lib/api.ts';

export function useStoreExports(storeSlug: string) {
  return useListStoreExports<ListStoreExports200, ApiError>(storeSlug, {
    query: {
      refetchInterval: (query) => {
        const exportsList = query.state.data?.items;
        const hasPending = exportsList?.some((item) => isPendingStoreExportStatus(item.status));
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
