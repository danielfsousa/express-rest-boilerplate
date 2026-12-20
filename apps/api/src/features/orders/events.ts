import type { OrderStatus } from '@starter/contracts';

export interface OrderEventMap {
  'order.placed': {
    storeId: string;
    orderId: string;
    status?: OrderStatus | undefined;
    totalCents: number;
    currency: string;
  };
  'order.status_changed': {
    storeId: string;
    orderId: string;
    previousStatus: string;
    nextStatus: string;
  };
}
