import type { MerchantOrderAction, OrderStatus } from '@starter/contracts';
import type { ButtonVariant, StatusPillTone } from '@starter/ui';

export const ORDER_STATUS_TONE: Record<OrderStatus, StatusPillTone> = {
  pending_payment: 'warning',
  paid: 'info',
  fulfilled: 'success',
  cancelled: 'error',
  refunded: 'neutral',
};

export interface MerchantOrderActionMeta {
  readonly label: string;
  readonly variant: ButtonVariant;
}

export const MERCHANT_ORDER_ACTION_META: Record<MerchantOrderAction, MerchantOrderActionMeta> = {
  fulfilled: { label: 'Mark Fulfilled', variant: 'primary' },
  cancelled: { label: 'Cancel', variant: 'destructive' },
  refunded: { label: 'Refund', variant: 'secondary' },
};
