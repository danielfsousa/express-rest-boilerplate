import { createRoute, z } from '@hono/zod-openapi';
import {
  conflictErrorSchema,
  createOrderSchema,
  forbiddenErrorSchema,
  listOrdersResponseSchema,
  orderSchema,
  storeNotFoundErrorSchema,
  unauthorizedErrorSchema,
  updateOrderStatusSchema,
} from '@starter/contracts';
import type { CreateOrderInput, Order, UpdateOrderStatusInput } from '@starter/contracts';
import { API_ERROR_EXAMPLES, formatErrorResponse } from '#/errors.ts';
import { storeNotFoundError } from '#/features/stores/stores.domain.ts';
import {
  createOrderNotFoundErrorSchema,
  orderNotFoundError,
  orderNotFoundErrorSchema,
} from './orders.domain.ts';

const EXAMPLE_ORDER_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const EXAMPLE_BOOK_ID = '550e8400-e29b-41d4-a716-446655440000';

const storeParamSchema = z.object({
  storeSlug: z.string().min(1).openapi({ example: 'acme-books' }),
});

const orderParamSchema = z.object({
  storeSlug: z.string().min(1).openapi({ example: 'acme-books' }),
  orderId: z.uuid().openapi({ example: EXAMPLE_ORDER_ID }),
});

const createOrderExample: CreateOrderInput = {
  customerEmail: 'reader@example.com',
  customerName: 'Ada Lovelace',
  customerLocale: 'en',
  items: [{ bookId: EXAMPLE_BOOK_ID, quantity: 2 }],
};

const orderExample: Order = {
  id: EXAMPLE_ORDER_ID,
  storeId: 'org_01J9X8K2M4N5P6Q7R8S9T0V1W2',
  customerId: 'cust_01J9X8K2M4N5P6Q7R8S9T0V1W2',
  customerEmail: 'reader@example.com',
  customerName: 'Ada Lovelace',
  status: 'pending_payment',
  totalCents: 8998,
  currency: 'USD',
  stripeCheckoutSessionId: 'cs_test_a1b2c3d4',
  checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_a1b2c3d4',
  items: [
    {
      id: 'item_01J9X8K2M4N5P6Q7R8S9T0V1W2',
      bookId: EXAMPLE_BOOK_ID,
      title: 'Designing Data-Intensive Applications',
      sku: 'DDIA-001',
      quantity: 2,
      unitPriceCents: 4499,
    },
  ],
  createdAt: '2026-01-15T11:00:00.000Z',
  updatedAt: '2026-01-15T11:00:00.000Z',
};

const updateOrderStatusExample: UpdateOrderStatusInput = {
  status: 'fulfilled',
};

export const createOrderRoute = createRoute({
  operationId: 'createOrder',
  method: 'post',
  path: '/',
  tags: ['orders'],
  summary: 'Place an order for one or more books',
  request: {
    params: storeParamSchema,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: createOrderSchema,
          example: createOrderExample,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Order created',
      content: {
        'application/json': {
          schema: orderSchema,
          example: orderExample,
        },
      },
    },
    404: {
      description: 'Store or book not found',
      content: {
        'application/json': {
          schema: createOrderNotFoundErrorSchema,
          example: storeNotFoundError('acme-books'),
        },
      },
    },
    409: {
      description: 'Insufficient stock',
      content: {
        'application/json': {
          schema: conflictErrorSchema,
          example: formatErrorResponse({
            type: 'invalid_request_error',
            code: 'conflict',
            message: 'Insufficient stock for "Designing Data-Intensive Applications"',
          }),
        },
      },
    },
  },
});

export const listOrdersRoute = createRoute({
  operationId: 'listOrders',
  method: 'get',
  path: '/',
  tags: ['orders'],
  summary: 'List orders for a store (merchant only)',
  request: {
    params: storeParamSchema,
  },
  responses: {
    200: {
      description: 'Store orders',
      content: {
        'application/json': {
          schema: listOrdersResponseSchema,
          example: { orders: [orderExample] },
        },
      },
    },
    401: {
      description: 'Authentication required',
      content: {
        'application/json': {
          schema: unauthorizedErrorSchema,
          example: API_ERROR_EXAMPLES.unauthorized,
        },
      },
    },
    403: {
      description: 'Store membership required',
      content: {
        'application/json': {
          schema: forbiddenErrorSchema,
          example: API_ERROR_EXAMPLES.forbidden,
        },
      },
    },
    404: {
      description: 'Store not found',
      content: {
        'application/json': {
          schema: storeNotFoundErrorSchema,
          example: storeNotFoundError('acme-books'),
        },
      },
    },
  },
});

export const getOrderRoute = createRoute({
  operationId: 'getOrder',
  method: 'get',
  path: '/{orderId}',
  tags: ['orders'],
  summary: 'Get order details by id',
  request: {
    params: orderParamSchema,
  },
  responses: {
    200: {
      description: 'Order details',
      content: {
        'application/json': {
          schema: orderSchema,
          example: orderExample,
        },
      },
    },
    404: {
      description: 'Order or store not found',
      content: {
        'application/json': {
          schema: orderNotFoundErrorSchema,
          example: orderNotFoundError(EXAMPLE_ORDER_ID),
        },
      },
    },
  },
});

export const updateOrderStatusRoute = createRoute({
  operationId: 'updateOrderStatus',
  method: 'patch',
  path: '/{orderId}/status',
  tags: ['orders'],
  summary: 'Transition order status (merchant only)',
  request: {
    params: orderParamSchema,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: updateOrderStatusSchema,
          example: updateOrderStatusExample,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated order',
      content: {
        'application/json': {
          schema: orderSchema,
          example: { ...orderExample, status: 'fulfilled' },
        },
      },
    },
    401: {
      description: 'Authentication required',
      content: {
        'application/json': {
          schema: unauthorizedErrorSchema,
          example: API_ERROR_EXAMPLES.unauthorized,
        },
      },
    },
    403: {
      description: 'Store membership required',
      content: {
        'application/json': {
          schema: forbiddenErrorSchema,
          example: API_ERROR_EXAMPLES.forbidden,
        },
      },
    },
    404: {
      description: 'Order or store not found',
      content: {
        'application/json': {
          schema: orderNotFoundErrorSchema,
          example: orderNotFoundError(EXAMPLE_ORDER_ID),
        },
      },
    },
    409: {
      description: 'Invalid order status transition',
      content: {
        'application/json': {
          schema: conflictErrorSchema,
          example: formatErrorResponse({
            type: 'invalid_request_error',
            code: 'conflict',
            message: 'Cannot transition order from "pending_payment" to "fulfilled"',
          }),
        },
      },
    },
  },
});
