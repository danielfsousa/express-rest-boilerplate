import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '#/components/app-layout.tsx';
import { MerchantNav } from '#/components/merchant-nav.tsx';
import { ExportsPanel } from '#/features/exports/index.ts';
import { StoreSwitcher } from '#/features/stores/index.ts';

export const Route = createFileRoute('/dashboard/$storeSlug/exports')({
  component: ExportsDashboardPage,
});

function ExportsDashboardPage() {
  const { storeSlug } = Route.useParams();

  return (
    <AppLayout
      title={`Exports: ${storeSlug}`}
      headerActions={<StoreSwitcher activeSlug={storeSlug} />}
    >
      <MerchantNav storeSlug={storeSlug} active="exports" />
      <ExportsPanel storeSlug={storeSlug} />
    </AppLayout>
  );
}
