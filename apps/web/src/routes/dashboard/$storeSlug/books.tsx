import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '#/components/app-layout.tsx';
import { MerchantNav } from '#/components/merchant-nav.tsx';
import { BookForm, MerchantBooksTable } from '#/features/books/index.ts';
import { StoreSwitcher } from '#/features/stores/index.ts';

export const Route = createFileRoute('/dashboard/$storeSlug/books')({
  component: MerchantBooksPage,
});

function MerchantBooksPage() {
  const { storeSlug } = Route.useParams();

  return (
    <AppLayout
      title={`Books: ${storeSlug}`}
      headerActions={<StoreSwitcher activeSlug={storeSlug} />}
    >
      <MerchantNav storeSlug={storeSlug} active="books" />
      <BookForm storeSlug={storeSlug} />
      <MerchantBooksTable storeSlug={storeSlug} />
    </AppLayout>
  );
}
