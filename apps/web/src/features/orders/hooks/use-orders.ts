import type { CreateOrderInput, UpdateOrderStatusInput } from '@starter/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getListBooksQueryKey } from '#/lib/api/generated/books/books.ts';
import {
  createOrder,
  getGetOrderQueryKey,
  getListOrdersQueryKey,
  updateOrderStatus,
  useGetOrder,
  useListOrders,
} from '#/lib/api/generated/orders/orders.ts';
import type { GetOrder200 } from '#/lib/api/generated/model/getOrder200.ts';
import type { ListOrders200 } from '#/lib/api/generated/model/listOrders200.ts';
import type { ApiError } from '#/lib/api-mutator.ts';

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
