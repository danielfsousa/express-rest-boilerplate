import type { CreateStoreInput } from '@starter/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { GetStore200 } from '#/lib/api/generated/model/getStore200.ts';
import type { ListStores200 } from '#/lib/api/generated/model/listStores200.ts';
import type { UpdateStoreBody } from '#/lib/api/generated/model/updateStoreBody.ts';
import {
  createStore,
  getGetStoreQueryKey,
  getListStoresQueryKey,
  updateStore,
  useGetStore,
  useListStores,
} from '#/lib/api/generated/stores/stores.ts';
import type { ApiError } from '#/lib/api-mutator.ts';

export function useStores(enabled = true) {
  return useListStores<ListStores200, ApiError>({ query: { enabled } });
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
