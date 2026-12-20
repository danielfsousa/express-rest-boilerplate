import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '#/components/app-layout.tsx';
import { MerchantNav } from '#/components/merchant-nav.tsx';
import { BillingPanel } from '#/features/billing/index.ts';
import { StoreSwitcher } from '#/features/stores/index.ts';

export const Route = createFileRoute('/dashboard/$storeSlug/billing')({
  component: BillingDashboardPage,
});

function BillingDashboardPage() {
  const { storeSlug } = Route.useParams();

  return (
    <AppLayout
      title={`Billing: ${storeSlug}`}
      headerActions={<StoreSwitcher activeSlug={storeSlug} />}
    >
      <MerchantNav storeSlug={storeSlug} active="billing" />
      <BillingPanel storeSlug={storeSlug} />
    </AppLayout>
  );
}
