import { getMerchantOrderActions } from '@starter/contracts';
import {
  Banner,
  Button,
  DataRow,
  EmptyNotice,
  SectionCard,
  Spinner,
  StatusPill,
} from '@starter/ui';
import { useOrderRealtime } from '#/features/realtime/index.ts';
import { formatCurrency } from '#/lib/format.ts';
import { useOrders, useUpdateOrderStatus } from '../hooks/use-orders.ts';
import { MERCHANT_ORDER_ACTION_META, ORDER_STATUS_TONE } from '../order-status-ui.ts';

export function MerchantOrdersTable({ storeSlug }: { storeSlug: string }) {
  useOrderRealtime({ storeSlug });
  const { data, isLoading, error, refetch } = useOrders(storeSlug);
  const updateStatus = useUpdateOrderStatus(storeSlug);

  if (isLoading) {
    return <Spinner />;
  }

  if (error) {
    return (
      <Banner status="error" title="Could not load orders" description={error.message}>
        <Button
          label="Retry"
          variant="secondary"
          size="sm"
          onClick={() => {
            void refetch();
          }}
        />
      </Banner>
    );
  }

  return (
    <SectionCard title={`Orders (${String(data?.orders.length ?? 0)})`}>
      {updateStatus.error ? (
        <Banner
          status="error"
          title="Order status update failed"
          description={updateStatus.error.message}
        />
      ) : null}
      {data?.orders.length === 0 ? (
        <EmptyNotice
          title="No orders placed yet."
          description="Customer orders from your storefront will appear here in real time."
          isCompact
        />
      ) : null}
      {data?.orders.map((order) => {
        const allowedActions = getMerchantOrderActions(order.status);
        return (
          <DataRow
            key={order.id}
            title={`${order.customerName} (${order.customerEmail})`}
            subtitle={`Total: ${formatCurrency(order.totalCents, order.currency)} · Items: ${String(order.items.length)}`}
            status={<StatusPill tone={ORDER_STATUS_TONE[order.status]} label={order.status} />}
            actions={
              allowedActions.length > 0 ? (
                <>
                  {allowedActions.map((nextStatus) => {
                    const meta = MERCHANT_ORDER_ACTION_META[nextStatus];
                    return (
                      <Button
                        key={nextStatus}
                        label={meta.label}
                        variant={meta.variant}
                        size="sm"
                        onClick={() => {
                          updateStatus.mutate({
                            orderId: order.id,
                            input: { status: nextStatus },
                          });
                        }}
                      />
                    );
                  })}
                </>
              ) : undefined
            }
          />
        );
      })}
    </SectionCard>
  );
}
