import { Banner, Spinner } from '@starter/ui';
import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '#/components/app-layout.tsx';
import { MerchantNav } from '#/components/merchant-nav.tsx';
import { StoreSettingsForm, StoreSwitcher, useStore } from '#/features/stores/index.ts';

export const Route = createFileRoute('/dashboard/$storeSlug/')({
  component: MerchantDashboardPage,
});

function MerchantDashboardPage() {
  const { storeSlug } = Route.useParams();
  const { data: store, isLoading, error } = useStore(storeSlug);

  return (
    <AppLayout
      title={`Console: ${store?.name ?? storeSlug}`}
      headerActions={<StoreSwitcher activeSlug={storeSlug} />}
    >
      <MerchantNav storeSlug={storeSlug} active="settings" />
      {isLoading ? <Spinner /> : null}
      {error || !store ? (
        <Banner status="error" title="Store not found" />
      ) : (
        <StoreSettingsForm
          key={store.slug}
          storeSlug={store.slug}
          initialName={store.name}
          initialThreshold={store.lowStockThreshold}
        />
      )}
    </AppLayout>
  );
}
