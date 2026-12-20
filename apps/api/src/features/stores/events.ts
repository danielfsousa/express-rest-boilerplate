export interface StoreEventMap {
  'store.plan_changed': {
    storeId: string;
    plan: 'free' | 'pro';
    status: string;
  };
}
