import type {
  AdminOverviewResponse,
  Book,
  ListBooksResponse,
  ListOrdersResponse,
  ListStoreExportsResponse,
  Order,
  OrderStatus,
  Store,
  StoreBillingSummary,
  StoreExport,
  StoreListResponse,
} from '@starter/contracts';
import { http, HttpResponse } from 'msw';
import type { RequestHandler } from 'msw';

export interface MockUser {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  banned: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export interface MockSession {
  id: string;
  userId: string;
  impersonatedBy: string | null;
}

export interface AppMockState {
  currentUser: MockUser | null;
  currentSession: MockSession | null;
  users: Array<MockUser>;
  stores: Array<Store>;
  books: Array<Book>;
  orders: Array<Order>;
  exports: Array<StoreExport>;
  billingByStoreId: Map<string, StoreBillingSummary>;
}

export interface CreateAppMockHandlersOptions {
  apiBaseUrl?: string | undefined;
  initialUser?: MockUser | null | undefined;
  initialImpersonatedBy?: string | null | undefined;
  stores?: Array<Store> | undefined;
  books?: Array<Book> | undefined;
  orders?: Array<Order> | undefined;
  exports?: Array<StoreExport> | undefined;
}

export interface AppMockServerKit {
  handlers: Array<RequestHandler>;
  state: AppMockState;
}

interface MockContext {
  base: string;
  now: string;
  state: AppMockState;
  nextId: (prefix: string) => string;
  findStore: (slug: string) => Store | undefined;
}

const DEFAULT_API_BASE = '*';

/**
 * Per-test stateful MSW handler factory (all state scoped inside a closure, zero shared globals).
 * Shared between Vitest component tests and Playwright E2E journeys.
 *
 * Route overview:
 *   /api/auth/*                        → createAuthHandlers
 *   /api/v1/stores*                    → createStoreHandlers
 *   /api/v1/stores/:storeSlug/books*   → createBookHandlers
 *   /api/v1/stores/:storeSlug/orders*  → createOrderHandlers
 *   /api/v1/stores/:storeSlug/exports* → createExportHandlers
 *   /api/v1/stores/:storeSlug/billing* → createBillingHandlers
 *   /api/v1/admin/*                    → createAdminHandlers
 */
export function createAppMockHandlers(
  options: CreateAppMockHandlersOptions = {},
): AppMockServerKit {
  const ctx = createMockContext(options);
  const handlers: Array<RequestHandler> = [
    ...createAuthHandlers(ctx),
    ...createStoreHandlers(ctx),
    ...createBookHandlers(ctx),
    ...createOrderHandlers(ctx),
    ...createExportHandlers(ctx),
    ...createBillingHandlers(ctx),
    ...createAdminHandlers(ctx),
  ];
  return { handlers, state: ctx.state };
}

function createAuthHandlers({ base, state, nextId }: MockContext): Array<RequestHandler> {
  return [
    http.get(`${base}/api/auth/get-session`, () => {
      if (!state.currentUser || !state.currentSession) {
        return HttpResponse.json(null);
      }
      return HttpResponse.json({ user: state.currentUser, session: state.currentSession });
    }),

    http.post(`${base}/api/auth/sign-up/email`, async ({ request }) => {
      const body = await readJsonMap(request);
      const user: MockUser = {
        id: nextId('user'),
        name: asString(body.get('name'), 'New User'),
        email: asString(body.get('email'), 'user@blueprint.test'),
        role: 'user',
        banned: false,
        emailVerified: true,
        createdAt: new Date().toISOString(),
      };
      state.users.push(user);
      state.currentUser = user;
      state.currentSession = { id: nextId('sess'), userId: user.id, impersonatedBy: null };
      return HttpResponse.json({ user, session: state.currentSession });
    }),

    http.post(`${base}/api/auth/sign-in/email`, async ({ request }) => {
      const body = await readJsonMap(request);
      const email = asString(body.get('email'), 'user@blueprint.test');
      const existing = state.users.find((u) => u.email === email);
      const user: MockUser = existing ?? {
        id: nextId('user'),
        name: email.split('@')[0] ?? 'User',
        email,
        role: 'user',
        banned: false,
        emailVerified: true,
        createdAt: new Date().toISOString(),
      };
      if (!existing) {
        state.users.push(user);
      }
      state.currentUser = user;
      state.currentSession = { id: nextId('sess'), userId: user.id, impersonatedBy: null };
      return HttpResponse.json({ user, session: state.currentSession });
    }),

    http.post(`${base}/api/auth/sign-out`, () => {
      state.currentUser = null;
      state.currentSession = null;
      return HttpResponse.json({ success: true });
    }),

    http.post(`${base}/api/auth/request-password-reset`, () => HttpResponse.json({ status: true })),

    http.post(`${base}/api/auth/reset-password`, async ({ request }) => {
      const body = await readJsonMap(request);
      const token = asString(body.get('token'), '');
      if (!token || token === 'invalid') {
        return HttpResponse.json({ message: 'Invalid or expired reset token' }, { status: 400 });
      }
      return HttpResponse.json({ status: true });
    }),

    http.post(`${base}/api/auth/admin/impersonate-user`, async ({ request }) => {
      const body = await readJsonMap(request);
      const target = state.users.find((u) => u.id === asString(body.get('userId'), ''));
      if (!target || !state.currentUser) {
        return HttpResponse.json({ message: 'User not found' }, { status: 404 });
      }
      const adminId = state.currentUser.id;
      state.currentUser = target;
      state.currentSession = { id: nextId('sess'), userId: target.id, impersonatedBy: adminId };
      return HttpResponse.json({ user: target, session: state.currentSession });
    }),

    http.post(`${base}/api/auth/admin/stop-impersonating`, () => {
      if (state.currentSession?.impersonatedBy) {
        const admin = state.users.find((u) => u.id === state.currentSession?.impersonatedBy);
        if (admin) {
          state.currentUser = admin;
          state.currentSession = { id: nextId('sess'), userId: admin.id, impersonatedBy: null };
        }
      }
      return HttpResponse.json({ success: true });
    }),
  ];
}

function createStoreHandlers({
  base,
  state,
  nextId,
  findStore,
}: MockContext): Array<RequestHandler> {
  return [
    http.get(`${base}/api/v1/stores`, () => {
      if (!state.currentUser) {
        return HttpResponse.json(
          {
            error: {
              type: 'authentication_error',
              code: 'UNAUTHORIZED',
              message: 'Unauthorized',
            },
          },
          { status: 401 },
        );
      }
      const payload: StoreListResponse = { stores: state.stores };
      return HttpResponse.json(payload);
    }),

    http.post(`${base}/api/v1/stores`, async ({ request }) => {
      if (!state.currentUser) {
        return HttpResponse.json(
          {
            error: {
              type: 'authentication_error',
              code: 'UNAUTHORIZED',
              message: 'Unauthorized',
            },
          },
          { status: 401 },
        );
      }
      const body = await readJsonMap(request);
      const slug = asString(body.get('slug'), '');
      const name = asString(body.get('name'), '');
      if (state.stores.some((s) => s.slug === slug)) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'CONFLICT',
              message: 'Store slug already exists',
            },
          },
          { status: 409 },
        );
      }
      const created: Store = {
        id: nextId('store'),
        slug,
        name,
        logo: null,
        lowStockThreshold: 5,
        role: 'owner',
      };
      state.stores.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),

    http.get(`${base}/api/v1/stores/:storeSlug`, ({ params }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json(store);
    }),

    http.patch(`${base}/api/v1/stores/:storeSlug`, async ({ params, request }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const body = await readJsonMap(request);
      const nextName = body.get('name');
      if (typeof nextName === 'string') {
        store.name = nextName;
      }
      const nextThreshold = body.get('lowStockThreshold');
      if (typeof nextThreshold === 'number') {
        store.lowStockThreshold = nextThreshold;
      }
      return HttpResponse.json(store);
    }),
  ];
}

function createBookHandlers({
  base,
  state,
  nextId,
  findStore,
}: MockContext): Array<RequestHandler> {
  return [
    http.get(`${base}/api/v1/stores/:storeSlug/books`, ({ params, request }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const url = new URL(request.url);
      const search = url.searchParams.get('search')?.toLowerCase() ?? '';
      const publishedParam = url.searchParams.get('published');
      const books = state.books.filter((book) => {
        if (book.storeId !== store.id) {
          return false;
        }
        if (publishedParam === 'true' && !book.published) {
          return false;
        }
        if (publishedParam === 'false' && book.published) {
          return false;
        }
        if (search && !`${book.title} ${book.author} ${book.sku}`.toLowerCase().includes(search)) {
          return false;
        }
        return true;
      });
      const payload: ListBooksResponse = {
        books,
        total: books.length,
        limit: 20,
        offset: 0,
      };
      return HttpResponse.json(payload);
    }),

    http.post(`${base}/api/v1/stores/:storeSlug/books`, async ({ params, request }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const body = await readJsonMap(request);
      const timestamp = new Date().toISOString();
      const publishedRaw = body.get('published');
      const created: Book = {
        id: nextId('book'),
        storeId: store.id,
        sku: asString(body.get('sku'), 'SKU-1'),
        title: asString(body.get('title'), 'Untitled'),
        author: asString(body.get('author'), 'Unknown'),
        description: asString(body.get('description'), ''),
        priceCents: asNumber(body.get('priceCents'), 1000),
        currency: asString(body.get('currency'), 'USD'),
        stock: asNumber(body.get('stock'), 1),
        published: typeof publishedRaw === 'boolean' ? publishedRaw : true,
        coverKey: null,
        coverUrl: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      state.books.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),

    http.get(`${base}/api/v1/stores/:storeSlug/books/:bookId`, ({ params }) => {
      const store = findStore(String(params['storeSlug']));
      const book = state.books.find(
        (b) => b.storeId === store?.id && b.id === String(params['bookId']),
      );
      if (!book) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Book not found',
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json(book);
    }),

    http.patch(`${base}/api/v1/stores/:storeSlug/books/:bookId`, async ({ params, request }) => {
      const store = findStore(String(params['storeSlug']));
      const book = state.books.find(
        (b) => b.storeId === store?.id && b.id === String(params['bookId']),
      );
      if (!book) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Book not found',
            },
          },
          { status: 404 },
        );
      }
      const body = await readJsonMap(request);
      const nextTitle = body.get('title');
      if (typeof nextTitle === 'string') {
        book.title = nextTitle;
      }
      const nextPublished = body.get('published');
      if (typeof nextPublished === 'boolean') {
        book.published = nextPublished;
      }
      const nextStock = body.get('stock');
      if (typeof nextStock === 'number') {
        book.stock = nextStock;
      }
      book.updatedAt = new Date().toISOString();
      return HttpResponse.json(book);
    }),
  ];
}

function createOrderHandlers({
  base,
  state,
  nextId,
  findStore,
}: MockContext): Array<RequestHandler> {
  return [
    http.get(`${base}/api/v1/stores/:storeSlug/orders`, ({ params }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const payload: ListOrdersResponse = {
        orders: state.orders.filter((o) => o.storeId === store.id),
      };
      return HttpResponse.json(payload);
    }),

    http.post(`${base}/api/v1/stores/:storeSlug/orders`, async ({ params, request }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const body = await readJsonMap(request);
      const itemsRaw = body.get('items');
      const rawItems: Array<unknown> = Array.isArray(itemsRaw) ? itemsRaw : [];
      const orderItems: Order['items'] = [];
      let totalCents = 0;

      for (const entry of rawItems) {
        if (typeof entry !== 'object' || entry === null) {
          continue;
        }
        const entryMap = new Map<string, unknown>(Object.entries(entry));
        const book = state.books.find(
          (b) => b.storeId === store.id && b.id === asString(entryMap.get('bookId'), ''),
        );
        const quantity = asNumber(entryMap.get('quantity'), 1);
        if (!book) {
          return HttpResponse.json(
            { error: { code: 'NOT_FOUND', message: 'Book not found' } },
            { status: 404 },
          );
        }
        if (book.stock < quantity) {
          return HttpResponse.json(
            {
              error: {
                type: 'invalid_request_error',
                code: 'CONFLICT',
                message: `Insufficient stock for ${book.title}`,
              },
            },
            { status: 409 },
          );
        }
        book.stock -= quantity;
        totalCents += book.priceCents * quantity;
        orderItems.push({
          id: nextId('oi'),
          bookId: book.id,
          sku: book.sku,
          title: book.title,
          quantity,
          unitPriceCents: book.priceCents,
        });
      }

      const timestamp = new Date().toISOString();
      const order: Order = {
        id: nextId('ord'),
        storeId: store.id,
        customerId: nextId('cust'),
        customerName: asString(body.get('customerName'), 'Customer'),
        customerEmail: asString(body.get('customerEmail'), 'customer@blueprint.test'),
        status: 'pending_payment',
        totalCents,
        currency: 'USD',
        stripeCheckoutSessionId: null,
        checkoutUrl: null,
        items: orderItems,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      state.orders.push(order);
      return HttpResponse.json(order, { status: 201 });
    }),

    http.get(`${base}/api/v1/stores/:storeSlug/orders/:orderId`, ({ params }) => {
      const store = findStore(String(params['storeSlug']));
      const order = state.orders.find(
        (o) => o.storeId === store?.id && o.id === String(params['orderId']),
      );
      if (!order) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Order not found',
            },
          },
          { status: 404 },
        );
      }
      return HttpResponse.json(order);
    }),

    http.patch(
      `${base}/api/v1/stores/:storeSlug/orders/:orderId/status`,
      async ({ params, request }) => {
        const store = findStore(String(params['storeSlug']));
        const order = state.orders.find(
          (o) => o.storeId === store?.id && o.id === String(params['orderId']),
        );
        if (!order) {
          return HttpResponse.json(
            { error: { code: 'NOT_FOUND', message: 'Order not found' } },
            { status: 404 },
          );
        }
        const body = await readJsonMap(request);
        const status = asString(body.get('status'), order.status);
        if (
          status === 'pending_payment' ||
          status === 'paid' ||
          status === 'fulfilled' ||
          status === 'cancelled' ||
          status === 'refunded'
        ) {
          order.status = status satisfies OrderStatus;
        }
        order.updatedAt = new Date().toISOString();
        return HttpResponse.json(order);
      },
    ),
  ];
}

function createExportHandlers({
  base,
  state,
  nextId,
  findStore,
}: MockContext): Array<RequestHandler> {
  return [
    http.get(`${base}/api/v1/stores/:storeSlug/exports`, ({ params }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const payload: ListStoreExportsResponse = {
        items: state.exports.filter((e) => e.storeId === store.id),
      };
      return HttpResponse.json(payload);
    }),

    http.post(`${base}/api/v1/stores/:storeSlug/exports/books`, ({ params }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const timestamp = new Date().toISOString();
      const job: StoreExport = {
        id: nextId('exp'),
        storeId: store.id,
        requestedByUserId: state.currentUser?.id ?? 'user-merchant',
        status: 'completed',
        fileKey: `exports/${store.id}/books.csv`,
        downloadUrl: `${base}/downloads/books.csv`,
        createdAt: timestamp,
        completedAt: timestamp,
      };
      state.exports.unshift(job);
      return HttpResponse.json(job, { status: 202 });
    }),
  ];
}

function createBillingHandlers({ base, state, findStore }: MockContext): Array<RequestHandler> {
  return [
    http.get(`${base}/api/v1/stores/:storeSlug/billing`, ({ params }) => {
      const store = findStore(String(params['storeSlug']));
      if (!store) {
        return HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'NOT_FOUND',
              message: 'Store not found',
            },
          },
          { status: 404 },
        );
      }
      const summary = state.billingByStoreId.get(store.id) ?? {
        plan: 'free',
        status: 'active',
        publishedBookCount: state.books.filter((b) => b.storeId === store.id && b.published).length,
        bookLimit: 25,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
      };
      return HttpResponse.json(summary);
    }),
  ];
}

function createAdminHandlers({ base, now, state }: MockContext): Array<RequestHandler> {
  return [
    http.get(`${base}/api/v1/admin/overview`, () => {
      if (!state.currentUser || state.currentUser.role !== 'admin') {
        return HttpResponse.json(
          {
            error: {
              type: 'authorization_error',
              code: 'FORBIDDEN',
              message: 'Forbidden',
            },
          },
          { status: 403 },
        );
      }
      const overview: AdminOverviewResponse = {
        totalStores: state.stores.length,
        activeProStores: 0,
        totalUsers: state.users.length,
        totalOrders: state.orders.length,
        totalRevenueCents: state.orders.reduce((sum, o) => sum + o.totalCents, 0),
        stores: state.stores.map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
          plan: 'free',
          subscriptionStatus: 'active',
          memberCount: 1,
          publishedBookCount: state.books.filter((b) => b.storeId === s.id && b.published).length,
          orderCount: state.orders.filter((o) => o.storeId === s.id).length,
          revenueCents: state.orders
            .filter((o) => o.storeId === s.id)
            .reduce((sum, o) => sum + o.totalCents, 0),
          createdAt: now,
        })),
        users: state.users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          banned: u.banned,
          banReason: null,
          storeCount: state.stores.length,
          createdAt: u.createdAt,
        })),
      };
      return HttpResponse.json(overview);
    }),
  ];
}

function createMockContext(options: CreateAppMockHandlersOptions): MockContext {
  const base = (options.apiBaseUrl ?? DEFAULT_API_BASE).replace(/\/+$/, '');
  const now = new Date().toISOString();

  const defaultStore: Store = {
    id: 'store-default',
    slug: 'default',
    name: 'Starter Demo Store',
    logo: null,
    lowStockThreshold: 5,
    role: 'owner',
  };

  const defaultBook: Book = {
    id: 'book-1',
    storeId: defaultStore.id,
    sku: 'BP-001',
    title: 'Designing Reliable Systems',
    author: 'Ada Lovelace',
    description: 'Practical guide to deterministic full-stack architecture.',
    priceCents: 2999,
    currency: 'USD',
    stock: 10,
    published: true,
    coverKey: null,
    coverUrl: null,
    createdAt: now,
    updatedAt: now,
  };

  const initialUser = options.initialUser ?? null;
  const state: AppMockState = {
    currentUser: initialUser,
    currentSession: initialUser
      ? {
          id: 'sess-initial',
          userId: initialUser.id,
          impersonatedBy: options.initialImpersonatedBy ?? null,
        }
      : null,
    users: initialUser
      ? [initialUser]
      : [
          {
            id: 'user-merchant',
            name: 'Merchant User',
            email: 'merchant@blueprint.test',
            role: 'user',
            banned: false,
            emailVerified: true,
            createdAt: now,
          },
        ],
    stores: options.stores ? [...options.stores] : [defaultStore],
    books: options.books ? [...options.books] : [defaultBook],
    orders: options.orders ? [...options.orders] : [],
    exports: options.exports ? [...options.exports] : [],
    billingByStoreId: new Map(),
  };

  let idCounter = 1;
  return {
    base,
    now,
    state,
    nextId: (prefix: string) => {
      const id = `${prefix}-${String(idCounter)}`;
      idCounter += 1;
      return id;
    },
    findStore: (slug: string) => state.stores.find((store) => store.slug === slug),
  };
}

async function readJsonMap(request: Request): Promise<Map<string, unknown>> {
  try {
    const raw: unknown = await request.json();
    if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
      return new Map(Object.entries(raw));
    }
  } catch {
    // ignore malformed body
  }
  return new Map();
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
