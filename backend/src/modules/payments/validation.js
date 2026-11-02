import { z } from 'zod';

export const initiatePaymentSchema = {
  body: z.object({
    orderId: z.string().uuid('Invalid order ID format'),
  }),
};

export const getPaymentSchema = {
  params: z.object({
    id: z.string().uuid('Invalid payment ID format'),
  }),
};

export default {
  initiatePaymentSchema,
  getPaymentSchema,
};
