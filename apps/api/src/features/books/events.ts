export interface BookEventMap {
  'book.low_stock': {
    storeId: string;
    bookId: string;
    sku: string;
    stock: number;
  };
}
