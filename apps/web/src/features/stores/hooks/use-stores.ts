import type { CreateStoreInput } from '@starter/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createStore,
  getGetStoreQueryKey,
  getListStoresQueryKey,
  updateStore,
  useGetStore,
  useListStores,
} from '#/lib/api.ts';
import type { ApiError, GetStore200, ListStores200, UpdateStoreBody } from '#/lib/api.ts';

export function useStores(options?: { enabled?: boolean }) {
  return useListStores<ListStores200, ApiError>(
    options?.enabled === undefined ? undefined : { query: { enabled: options.enabled } },
  );
}

export function useStore(storeSlug: string) {
  return useGetStore<GetStore200, ApiError>(storeSlug);
}

export function useCreateStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStoreInput) => createStore(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: getListStoresQueryKey() });
    },
  });
}

export function useUpdateStore(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateStoreBody) => updateStore(storeSlug, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: getListStoresQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetStoreQueryKey(storeSlug) });
    },
  });
}
