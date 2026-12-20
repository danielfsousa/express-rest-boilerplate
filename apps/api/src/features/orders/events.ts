export interface OrderEventMap {
  'order.placed': {
    storeId: string;
    orderId: string;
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
