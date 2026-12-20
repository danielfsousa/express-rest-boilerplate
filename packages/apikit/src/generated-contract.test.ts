import {
  GetAdminOverviewResponse,
  GetBookResponse,
  GetHealthLiveResponse,
  GetOrderResponse,
  GetStoreBillingResponse,
  GetStoreExportResponse,
  GetStoreResponse,
  ListBooksResponse,
  ListOrdersResponse,
  ListStoresResponse,
} from '@starter/contracts/generated';
import { describe, expect, it } from 'vite-plus/test';
import { getGetAdminOverviewResponseMock } from './generated/admin/admin.msw.ts';
import { getGetStoreBillingResponseMock } from './generated/billing/billing.msw.ts';
import { getGetBookResponseMock, getListBooksResponseMock } from './generated/books/books.msw.ts';
import { getGetStoreExportResponseMock } from './generated/exports/exports.msw.ts';
import { getGetHealthLiveResponseMock } from './generated/health/health.msw.ts';
import {
  getAdminMock,
  getBillingMock,
  getBooksMock,
  getExportsMock,
  getHealthMock,
  getOrdersMock,
  getStoresMock,
} from './generated/index.msw.ts';
import {
  getGetOrderResponseMock,
  getListOrdersResponseMock,
} from './generated/orders/orders.msw.ts';
import {
  getGetStoreResponseMock,
  getListStoresResponseMock,
} from './generated/stores/stores.msw.ts';

describe('Orval contract-first codegen', () => {
  it('validates generated MSW Faker payloads against generated Zod v4 schemas', () => {
    expect(GetHealthLiveResponse.safeParse(getGetHealthLiveResponseMock()).success).toBe(true);
    expect(GetAdminOverviewResponse.safeParse(getGetAdminOverviewResponseMock()).success).toBe(
      true,
    );
    expect(ListStoresResponse.safeParse(getListStoresResponseMock()).success).toBe(true);
    expect(GetStoreResponse.safeParse(getGetStoreResponseMock()).success).toBe(true);
    expect(ListBooksResponse.safeParse(getListBooksResponseMock()).success).toBe(true);
    expect(GetBookResponse.safeParse(getGetBookResponseMock()).success).toBe(true);
    expect(ListOrdersResponse.safeParse(getListOrdersResponseMock()).success).toBe(true);
    expect(GetOrderResponse.safeParse(getGetOrderResponseMock()).success).toBe(true);
    expect(GetStoreExportResponse.safeParse(getGetStoreExportResponseMock()).success).toBe(true);
    expect(GetStoreBillingResponse.safeParse(getGetStoreBillingResponseMock()).success).toBe(true);
  });

  it('exports ready-to-use MSW v2 handler groups for every API tag', () => {
    const groups = [
      getHealthMock(),
      getAdminMock(),
      getStoresMock(),
      getBooksMock(),
      getOrdersMock(),
      getExportsMock(),
      getBillingMock(),
    ];

    for (const handlers of groups) {
      expect(handlers.length).toBeGreaterThan(0);
    }
  });
});
