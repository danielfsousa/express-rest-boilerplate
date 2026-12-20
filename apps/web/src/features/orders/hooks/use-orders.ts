import type { CreateOrderInput, UpdateOrderStatusInput } from '@starter/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createOrder,
  getGetOrderQueryKey,
  getListBooksQueryKey,
  getListOrdersQueryKey,
  updateOrderStatus,
  useGetOrder,
  useListOrders,
} from '#/lib/api.ts';
import type { ApiError, GetOrder200, ListOrders200 } from '#/lib/api.ts';

export function useOrders(storeSlug: string) {
  return useListOrders<ListOrders200, ApiError>(storeSlug);
}

export function useOrder(storeSlug: string, orderId: string) {
  return useGetOrder<GetOrder200, ApiError>(storeSlug, orderId);
}

export function useCreateOrder(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateOrderInput) => createOrder(storeSlug, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: getListBooksQueryKey(storeSlug) });
      void queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey(storeSlug) });
    },
  });
}

export function useUpdateOrderStatus(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, input }: { orderId: string; input: UpdateOrderStatusInput }) =>
      updateOrderStatus(storeSlug, orderId, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey(storeSlug) });
      void queryClient.invalidateQueries({
        queryKey: getGetOrderQueryKey(storeSlug, variables.orderId),
      });
      void queryClient.invalidateQueries({ queryKey: getListBooksQueryKey(storeSlug) });
    },
  });
}
