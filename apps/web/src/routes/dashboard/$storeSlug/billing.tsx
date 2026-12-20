import { Button } from '@starter/ui';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AppLayout } from '#/components/app-layout.tsx';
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
      <Link to="/dashboard/$storeSlug" params={{ storeSlug }}>
        <Button label="Back to console" variant="ghost" size="sm" />
      </Link>
      <BillingPanel storeSlug={storeSlug} />
    </AppLayout>
  );
}
