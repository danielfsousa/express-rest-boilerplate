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
import { createOrderNotFoundErrorSchema, orderNotFoundErrorSchema } from './orders.errors.ts';

const storeParamSchema = z.object({
  storeSlug: z.string().min(1),
});

const orderParamSchema = z.object({
  storeSlug: z.string().min(1),
  orderId: z.uuid(),
});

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
      content: { 'application/json': { schema: createOrderSchema } },
    },
  },
  responses: {
    201: {
      description: 'Order created',
      content: { 'application/json': { schema: orderSchema } },
    },
    404: {
      description: 'Store or book not found',
      content: { 'application/json': { schema: createOrderNotFoundErrorSchema } },
    },
    409: {
      description: 'Insufficient stock',
      content: { 'application/json': { schema: conflictErrorSchema } },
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
      content: { 'application/json': { schema: listOrdersResponseSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Store membership required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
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
      content: { 'application/json': { schema: orderSchema } },
    },
    404: {
      description: 'Order or store not found',
      content: { 'application/json': { schema: orderNotFoundErrorSchema } },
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
      content: { 'application/json': { schema: updateOrderStatusSchema } },
    },
  },
  responses: {
    200: {
      description: 'Updated order',
      content: { 'application/json': { schema: orderSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Store membership required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Order or store not found',
      content: { 'application/json': { schema: orderNotFoundErrorSchema } },
    },
    409: {
      description: 'Invalid order status transition',
      content: { 'application/json': { schema: conflictErrorSchema } },
    },
  },
});
