import { orderStatusSchema } from '@starter/contracts';
import type { DomainEventBus } from './events.ts';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import {
  publishOrderCreatedEvent,
  publishOrderStatusChangedEvent,
} from './features/realtime/realtime.handlers.ts';

export interface RegisterDomainEventListenersParams {
  events: DomainEventBus;
  realtimeBroker: RealtimeBroker;
}

/**
 * Connects in-process domain events to side-effect adapters (realtime WebSockets, etc.).
 * Returns an unsubscribe function for graceful shutdown or isolated tests.
 */
export function registerDomainEventListeners({
  events,
  realtimeBroker,
}: RegisterDomainEventListenersParams): () => void {
  const unsubscribers = [
    events.on('order.placed', async (payload) => {
      await publishOrderCreatedEvent({
        broker: realtimeBroker,
        order: {
          id: payload.orderId,
          storeId: payload.storeId,
          status: payload.status ?? 'pending_payment',
          totalCents: payload.totalCents,
          currency: payload.currency,
        },
      });
    }),

    events.on('order.status_changed', async (payload) => {
      const status = orderStatusSchema.safeParse(payload.nextStatus);
      if (!status.success) {
        return;
      }
      await publishOrderStatusChangedEvent({
        broker: realtimeBroker,
        storeId: payload.storeId,
        orderId: payload.orderId,
        status: status.data,
      });
    }),
  ];

  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };
}
