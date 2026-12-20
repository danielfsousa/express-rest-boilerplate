import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '#/components/app-layout.tsx';
import { MerchantNav } from '#/components/merchant-nav.tsx';
import { MerchantOrdersTable } from '#/features/orders/index.ts';
import { StoreSwitcher } from '#/features/stores/index.ts';

export const Route = createFileRoute('/dashboard/$storeSlug/orders')({
  component: MerchantOrdersPage,
});

function MerchantOrdersPage() {
  const { storeSlug } = Route.useParams();

  return (
    <AppLayout
      title={`Orders: ${storeSlug}`}
      headerActions={<StoreSwitcher activeSlug={storeSlug} />}
    >
      <MerchantNav storeSlug={storeSlug} active="orders" />
      <MerchantOrdersTable storeSlug={storeSlug} />
    </AppLayout>
  );
}
