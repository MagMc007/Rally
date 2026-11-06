import { z } from 'zod';
import { REFUND_STATUS } from './constants.js';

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

export const requestRefundSchema = {
  params: z.object({
    id: z.string().uuid('Invalid payment ID format'),
  }),
  body: z.object({
    reason: z
      .string({ required_error: 'Refund reason is required' })
      .trim()
      .min(5, 'Refund reason must be at least 5 characters')
      .max(1000, 'Refund reason must not exceed 1000 characters'),
  }),
};

export const approveRefundSchema = {
  params: z.object({
    id: z.string().uuid('Invalid refund ID format'),
  }),
};

export const rejectRefundSchema = {
  params: z.object({
    id: z.string().uuid('Invalid refund ID format'),
  }),
  body: z.object({
    rejectionReason: z
      .string({ required_error: 'Rejection reason is required' })
      .trim()
      .min(5, 'Rejection reason must be at least 5 characters')
      .max(1000, 'Rejection reason must not exceed 1000 characters'),
  }),
};

export const listRefundsSchema = {
  query: z.object({
    status: z
      .enum([
        REFUND_STATUS.REQUESTED,
        REFUND_STATUS.APPROVED,
        REFUND_STATUS.REJECTED,
        REFUND_STATUS.PROCESSED,
        REFUND_STATUS.FAILED,
      ])
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export default {
  initiatePaymentSchema,
  getPaymentSchema,
  requestRefundSchema,
  approveRefundSchema,
  rejectRefundSchema,
  listRefundsSchema,
};
