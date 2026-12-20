import {
  Banner,
  Button,
  DataRow,
  EmptyNotice,
  SectionCard,
  Spinner,
  StatusPill,
} from '@starter/ui';
import { formatCurrency } from '#/lib/format.ts';
import { useBooks, useDeleteBook, useUpdateBook } from '../hooks/use-books.ts';
import { CoverUpload } from './cover-upload.tsx';

export function MerchantBooksTable({ storeSlug }: { storeSlug: string }) {
  const { data, isLoading, error, refetch } = useBooks(storeSlug, { limit: 100 });
  const updateBook = useUpdateBook(storeSlug);
  const deleteBook = useDeleteBook(storeSlug);
  const mutationError = updateBook.error ?? deleteBook.error;

  if (isLoading) {
    return <Spinner />;
  }

  if (error) {
    return (
      <Banner status="error" title="Could not load catalog" description={error.message}>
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
    <SectionCard title={`Catalog (${String(data?.total ?? 0)})`}>
      {mutationError ? (
        <Banner status="error" title="Catalog update failed" description={mutationError.message} />
      ) : null}
      {data?.books.length === 0 ? (
        <EmptyNotice
          title="No books in this store yet."
          description="Use the Add book form to publish your first title to the storefront."
          isCompact
        />
      ) : null}
      {data?.books.map((book) => (
        <DataRow
          key={book.id}
          title={`${book.title} (${book.sku})`}
          subtitle={`${book.author} · ${formatCurrency(book.priceCents, book.currency)} · Stock: ${String(book.stock)}`}
          status={
            <StatusPill
              tone={book.published ? 'success' : 'neutral'}
              label={book.published ? 'Published' : 'Draft'}
            />
          }
          actions={
            <>
              <CoverUpload storeSlug={storeSlug} bookId={book.id} />
              <Button
                label={book.published ? 'Unpublish' : 'Publish'}
                variant="secondary"
                size="sm"
                onClick={() => {
                  updateBook.mutate({
                    bookId: book.id,
                    input: { published: !book.published },
                  });
                }}
              />
              <Button
                label="Delete"
                variant="destructive"
                size="sm"
                onClick={() => {
                  deleteBook.mutate(book.id);
                }}
              />
            </>
          }
        />
      ))}
    </SectionCard>
  );
}
