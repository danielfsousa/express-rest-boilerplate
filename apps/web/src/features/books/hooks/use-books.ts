import type { CreateBookInput, ListBooksQuery } from '@starter/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createBook,
  deleteBook,
  getGetBookQueryKey,
  getListBooksQueryKey,
  updateBook,
  uploadBookCover,
  useGetBook,
  useListBooks,
} from '#/lib/api/generated/books/books.ts';
import type { GetBook200 } from '#/lib/api/generated/model/getBook200.ts';
import type { ListBooks200 } from '#/lib/api/generated/model/listBooks200.ts';
import type { ListBooksParams } from '#/lib/api/generated/model/listBooksParams.ts';
import type { UpdateBookBody } from '#/lib/api/generated/model/updateBookBody.ts';
import type { ApiError } from '#/lib/api-mutator.ts';

function toListBooksParams(query?: Partial<ListBooksQuery>): ListBooksParams | undefined {
  if (!query) {
    return undefined;
  }
  const params: ListBooksParams = {};
  if (query.q !== undefined) {
    params.q = query.q;
  }
  if (query.published === 'true' || query.published === 'false') {
    params.published = query.published;
  }
  if (query.limit !== undefined) {
    params.limit = query.limit;
  }
  if (query.offset !== undefined) {
    params.offset = query.offset;
  }
  return params;
}

export function useBooks(storeSlug: string, query?: Partial<ListBooksQuery>) {
  return useListBooks<ListBooks200, ApiError>(storeSlug, toListBooksParams(query));
}

export function useBook(storeSlug: string, bookId: string) {
  return useGetBook<GetBook200, ApiError>(storeSlug, bookId);
}

export function useCreateBook(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBookInput) => createBook(storeSlug, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: getListBooksQueryKey(storeSlug) });
    },
  });
}

export function useUpdateBook(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookId, input }: { bookId: string; input: UpdateBookBody }) =>
      updateBook(storeSlug, bookId, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: getListBooksQueryKey(storeSlug) });
      void queryClient.invalidateQueries({
        queryKey: getGetBookQueryKey(storeSlug, variables.bookId),
      });
    },
  });
}

export function useDeleteBook(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookId: string) => deleteBook(storeSlug, bookId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: getListBooksQueryKey(storeSlug) });
    },
  });
}

export function useUploadBookCover(storeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookId, file }: { bookId: string; file: File }) =>
      uploadBookCover(storeSlug, bookId, { file }),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: getListBooksQueryKey(storeSlug) });
      void queryClient.invalidateQueries({
        queryKey: getGetBookQueryKey(storeSlug, variables.bookId),
      });
    },
  });
}
