import { z } from 'zod';

export const createOrderSchema = {
  body: z.object({
    ticketTypeId: z.string().uuid('Invalid ticket tier ID format'),
    quantity: z.coerce
      .number()
      .int('Quantity must be an integer')
      .min(1, 'Quantity must be at least 1')
      .max(10, 'Maximum order quantity cap is 10 tickets'),
  }),
};

export const getOrderSchema = {
  params: z.object({
    id: z.string().uuid('Invalid order ID format'),
  }),
};

export const cancelOrderSchema = {
  params: z.object({
    id: z.string().uuid('Invalid order ID format'),
  }),
};

export const listOrdersSchema = {
  query: z.object({
    status: z.enum(['PENDING', 'PAID', 'CANCELLED', 'REFUNDED']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export default {
  createOrderSchema,
  getOrderSchema,
  cancelOrderSchema,
  listOrdersSchema,
};
