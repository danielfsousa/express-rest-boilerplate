// @vitest-environment jsdom
import { createBookSchema, updateBookSchema } from '@starter/contracts';
import type { Book, CreateBookInput } from '@starter/contracts';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vite-plus/test';
import { renderWithAppProviders } from '#/test/render.tsx';
import { BookForm } from './book-form.tsx';
import { MerchantBooksTable } from './merchant-books-table.tsx';

const server = setupServer();

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: '00000000-0000-7000-8000-000000000001',
    storeId: 'store-1',
    sku: 'SKU-DDIA',
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    description: 'Distributed systems',
    priceCents: 3900,
    currency: 'USD',
    stock: 10,
    coverKey: null,
    coverUrl: null,
    published: true,
    createdAt: '2026-11-22T00:00:00.000Z',
    updatedAt: '2026-11-22T00:00:00.000Z',
    ...overrides,
  };
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe('Books components', () => {
  test('BookForm parses dollars and stock, submits book, resets, and displays errors', async () => {
    let submitted: CreateBookInput | null = null;
    server.use(
      http.post('*/api/v1/stores/acme/books', async ({ request }) => {
        submitted = createBookSchema.parse(await request.json());
        return HttpResponse.json(
          makeBook({
            sku: submitted.sku,
            title: submitted.title,
            author: submitted.author,
            priceCents: submitted.priceCents,
            stock: submitted.stock ?? 0,
            published: submitted.published ?? false,
          }),
          { status: 201 },
        );
      }),
    );

    await renderWithAppProviders(<BookForm storeSlug="acme" />);

    fireEvent.change(screen.getByLabelText(/SKU/i), { target: { value: 'SKU-NEW' } });
    fireEvent.change(screen.getByLabelText(/Title/i), { target: { value: 'Clean Architecture' } });
    fireEvent.change(screen.getByLabelText(/Author/i), { target: { value: 'Robert Martin' } });
    fireEvent.change(screen.getByLabelText(/Price/i), { target: { value: '24.50' } });
    fireEvent.change(screen.getByLabelText(/Stock/i), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add book' }));

    await waitFor(() => {
      expect(submitted).toEqual({
        sku: 'SKU-NEW',
        title: 'Clean Architecture',
        author: 'Robert Martin',
        description: '',
        priceCents: 2450,
        currency: 'USD',
        stock: 12,
        published: true,
      });
    });

    server.use(
      http.post('*/api/v1/stores/acme/books', () =>
        HttpResponse.json(
          {
            error: {
              type: 'billing_error',
              code: 'PLAN_LIMIT_EXCEEDED',
              message: 'Free plan limit reached',
            },
          },
          { status: 402 },
        ),
      ),
    );

    fireEvent.change(screen.getByLabelText(/SKU/i), { target: { value: 'SKU-26' } });
    fireEvent.change(screen.getByLabelText(/Title/i), { target: { value: 'Book 26' } });
    fireEvent.change(screen.getByLabelText(/Author/i), { target: { value: 'Author' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add book' }));

    expect(await screen.findByText('Free plan limit reached')).toBeTruthy();
  });

  test('MerchantBooksTable toggles publish, uploads cover, deletes book, and shows empty state', async () => {
    let books: Array<Book> = [makeBook()];
    let uploadedCover = false;

    server.use(
      http.get('*/api/v1/stores/acme/books', () =>
        HttpResponse.json({ books, total: books.length, limit: 100, offset: 0 }),
      ),
      http.patch('*/api/v1/stores/acme/books/:bookId', async ({ request }) => {
        const body = updateBookSchema.parse(await request.json());
        books = books.map((b) => ({ ...b, published: body.published ?? b.published }));
        return HttpResponse.json(books[0]);
      }),
      http.post('*/api/v1/stores/acme/books/:bookId/cover', () => {
        uploadedCover = true;
        return HttpResponse.json({ coverKey: 'covers/1.png', coverUrl: '/covers/1.png' });
      }),
      http.delete('*/api/v1/stores/acme/books/:bookId', () => {
        books = [];
        return HttpResponse.json({ deleted: true });
      }),
    );

    await renderWithAppProviders(<MerchantBooksTable storeSlug="acme" />);

    expect(
      await screen.findByText('Designing Data-Intensive Applications (SKU-DDIA)'),
    ).toBeTruthy();
    expect(screen.getByText('Published')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    expect(await screen.findByText('Draft')).toBeTruthy();

    const fileInput = screen.getByLabelText(/Upload cover/i);
    const file = new File(['png-bytes'], 'cover.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    await waitFor(() => {
      expect(uploadedCover).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('No books in this store yet.')).toBeTruthy();
  });
});
