export interface DomainEventMap {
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
  'book.low_stock': {
    storeId: string;
    bookId: string;
    sku: string;
    stock: number;
  };
  'store.plan_changed': {
    storeId: string;
    plan: 'free' | 'pro';
    status: string;
  };
}

export type DomainEventName = keyof DomainEventMap;
export type DomainEventListener<K extends DomainEventName> = (
  payload: DomainEventMap[K],
) => void | Promise<void>;

export interface DomainEventBus {
  on<K extends DomainEventName>(event: K, listener: DomainEventListener<K>): () => void;
  emit<K extends DomainEventName>(event: K, payload: DomainEventMap[K]): Promise<void>;
  listenerCount(event: DomainEventName): number;
}

type ListenerBuckets = {
  [K in DomainEventName]: Set<DomainEventListener<K>>;
};

export function createDomainEventBus(): DomainEventBus {
  const buckets: ListenerBuckets = {
    'order.placed': new Set(),
    'order.status_changed': new Set(),
    'book.low_stock': new Set(),
    'store.plan_changed': new Set(),
  };

  return {
    on<K extends DomainEventName>(event: K, listener: DomainEventListener<K>) {
      const bucket = buckets[event];
      bucket.add(listener);
      return () => {
        bucket.delete(listener);
      };
    },

    async emit<K extends DomainEventName>(event: K, payload: DomainEventMap[K]) {
      for (const listener of buckets[event]) {
        await listener(payload);
      }
    },

    listenerCount(event: DomainEventName) {
      return buckets[event].size;
    },
  };
}
