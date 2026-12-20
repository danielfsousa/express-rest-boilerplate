import type { AppType } from '@starter/api/app-type';
import {
  adminOverviewResponseSchema,
  adminStoreSummarySchema,
  adminUserSummarySchema,
  bookSchema,
  deleteBookResponseSchema,
  errorResponseSchema,
  listBooksResponseSchema,
  listOrdersResponseSchema,
  listStoreExportsResponseSchema,
  orderSchema,
  storeBillingSummarySchema,
  storeExportSchema,
  storeListResponseSchema,
  storeSchema,
  upgradeStoreResponseSchema,
  uploadCoverResponseSchema,
} from '@starter/contracts';
import type {
  AdminOverviewResponse,
  AdminStoreSummary,
  AdminUpdateStorePlanInput,
  AdminUpdateUserInput,
  AdminUserSummary,
  Book,
  CreateBookInput,
  CreateOrderInput,
  CreateStoreInput,
  ListBooksQuery,
  ListBooksResponse,
  ListOrdersResponse,
  ListStoreExportsResponse,
  Order,
  Store,
  StoreBillingSummary,
  StoreExport,
  StoreListResponse,
  UpdateBookInput,
  UpdateOrderStatusInput,
  UpdateStoreInput,
  UpgradeStoreResponse,
  UploadCoverResponse,
} from '@starter/contracts';
import { hc } from 'hono/client';
import { getApiBaseUrl } from './env.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getRpcClient() {
  return hc<AppType>(getApiBaseUrl(), {
    fetch: (input: RequestInfo | URL, init?: RequestInit) =>
      globalThis.fetch(input, { ...init, credentials: 'include' }),
  });
}

async function unwrapResponse<T>(response: Response, parse: (data: unknown) => T): Promise<T> {
  const payload: unknown = await response.json();
  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(payload);
    throw new ApiError(
      response.status,
      parsedError.success ? parsedError.data.error : 'Request failed',
    );
  }
  return parse(payload);
}

export const apiClient = {
  async listStores(): Promise<StoreListResponse> {
    const res = await getRpcClient().api.v1.stores.$get();
    return unwrapResponse(res, (data) => storeListResponseSchema.parse(data));
  },
  async createStore(input: CreateStoreInput): Promise<Store> {
    const res = await getRpcClient().api.v1.stores.$post({ json: input });
    return unwrapResponse(res, (data) => storeSchema.parse(data));
  },
  async getStore(storeSlug: string): Promise<Store> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].$get({
      param: { storeSlug },
    });
    return unwrapResponse(res, (data) => storeSchema.parse(data));
  },
  async updateStore(storeSlug: string, input: UpdateStoreInput): Promise<Store> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].$patch({
      param: { storeSlug },
      json: input,
    });
    return unwrapResponse(res, (data) => storeSchema.parse(data));
  },
  async listBooks(storeSlug: string, query?: Partial<ListBooksQuery>): Promise<ListBooksResponse> {
    const rpcQuery: Parameters<
      ReturnType<typeof getRpcClient>['api']['v1']['stores'][':storeSlug']['books']['$get']
    >[0]['query'] = {};
    if (query?.q !== undefined) {
      rpcQuery.q = query.q;
    }
    if (query?.published === 'true' || query?.published === 'false') {
      rpcQuery.published = query.published;
    }
    if (query?.limit !== undefined) {
      rpcQuery.limit = String(query.limit);
    }
    if (query?.offset !== undefined) {
      rpcQuery.offset = String(query.offset);
    }
    const res = await getRpcClient().api.v1.stores[':storeSlug'].books.$get({
      param: { storeSlug },
      query: rpcQuery,
    });
    return unwrapResponse(res, (data) => listBooksResponseSchema.parse(data));
  },
  async getBook(storeSlug: string, bookId: string): Promise<Book> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].books[':bookId'].$get({
      param: { storeSlug, bookId },
    });
    return unwrapResponse(res, (data) => bookSchema.parse(data));
  },
  async createBook(storeSlug: string, input: CreateBookInput): Promise<Book> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].books.$post({
      param: { storeSlug },
      json: input,
    });
    return unwrapResponse(res, (data) => bookSchema.parse(data));
  },
  async updateBook(storeSlug: string, bookId: string, input: UpdateBookInput): Promise<Book> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].books[':bookId'].$patch({
      param: { storeSlug, bookId },
      json: input,
    });
    return unwrapResponse(res, (data) => bookSchema.parse(data));
  },
  async deleteBook(storeSlug: string, bookId: string): Promise<{ deleted: true }> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].books[':bookId'].$delete({
      param: { storeSlug, bookId },
    });
    return unwrapResponse(res, (data) => deleteBookResponseSchema.parse(data));
  },
  async uploadBookCover(
    storeSlug: string,
    bookId: string,
    file: File,
  ): Promise<UploadCoverResponse> {
    const formData = new FormData();
    formData.set('file', file);
    const res = await fetch(
      `${getApiBaseUrl()}/api/v1/stores/${encodeURIComponent(storeSlug)}/books/${encodeURIComponent(bookId)}/cover`,
      { method: 'POST', body: formData, credentials: 'include' },
    );
    return unwrapResponse(res, (data) => uploadCoverResponseSchema.parse(data));
  },
  async createOrder(storeSlug: string, input: CreateOrderInput): Promise<Order> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].orders.$post({
      param: { storeSlug },
      json: input,
    });
    return unwrapResponse(res, (data) => orderSchema.parse(data));
  },
  async listOrders(storeSlug: string): Promise<ListOrdersResponse> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].orders.$get({
      param: { storeSlug },
    });
    return unwrapResponse(res, (data) => listOrdersResponseSchema.parse(data));
  },
  async getOrder(storeSlug: string, orderId: string): Promise<Order> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].orders[':orderId'].$get({
      param: { storeSlug, orderId },
    });
    return unwrapResponse(res, (data) => orderSchema.parse(data));
  },
  async updateOrderStatus(
    storeSlug: string,
    orderId: string,
    input: UpdateOrderStatusInput,
  ): Promise<Order> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].orders[':orderId'].status.$patch({
      param: { storeSlug, orderId },
      json: input,
    });
    return unwrapResponse(res, (data) => orderSchema.parse(data));
  },
  async getBilling(storeSlug: string): Promise<StoreBillingSummary> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].billing.$get({
      param: { storeSlug },
    });
    return unwrapResponse(res, (data) => storeBillingSummarySchema.parse(data));
  },
  async upgradeStore(storeSlug: string): Promise<UpgradeStoreResponse> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].billing.upgrade.$post({
      param: { storeSlug },
    });
    return unwrapResponse(res, (data) => upgradeStoreResponseSchema.parse(data));
  },
  async listExports(storeSlug: string): Promise<ListStoreExportsResponse> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].exports.$get({
      param: { storeSlug },
    });
    return unwrapResponse(res, (data) => listStoreExportsResponseSchema.parse(data));
  },
  async createBooksExport(storeSlug: string): Promise<StoreExport> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].exports.books.$post({
      param: { storeSlug },
    });
    return unwrapResponse(res, (data) => storeExportSchema.parse(data));
  },
  async getExport(storeSlug: string, exportId: string): Promise<StoreExport> {
    const res = await getRpcClient().api.v1.stores[':storeSlug'].exports[':exportId'].$get({
      param: { storeSlug, exportId },
    });
    return unwrapResponse(res, (data) => storeExportSchema.parse(data));
  },
  async getAdminOverview(): Promise<AdminOverviewResponse> {
    const res = await getRpcClient().api.v1.admin.overview.$get();
    return unwrapResponse(res, (data) => adminOverviewResponseSchema.parse(data));
  },
  async updateAdminStorePlan(
    storeSlug: string,
    input: AdminUpdateStorePlanInput,
  ): Promise<AdminStoreSummary> {
    const res = await getRpcClient().api.v1.admin.stores[':storeSlug'].plan.$patch({
      param: { storeSlug },
      json: input,
    });
    return unwrapResponse(res, (data) => adminStoreSummarySchema.parse(data));
  },
  async updateAdminUser(userId: string, input: AdminUpdateUserInput): Promise<AdminUserSummary> {
    const res = await getRpcClient().api.v1.admin.users[':userId'].$patch({
      param: { userId },
      json: input,
    });
    return unwrapResponse(res, (data) => adminUserSummarySchema.parse(data));
  },
};
