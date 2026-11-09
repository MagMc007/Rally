import { z } from 'zod';

/**
 * Validates route parameters requiring a UUID format.
 */
export const uuidParamSchema = z.object({
  id: z
    .string({ required_error: 'Identifier is required' })
    .uuid('Identifier must be a valid UUID'),
});

/**
 * Validates route parameters identifying a transaction (accepts UUID or transaction reference).
 */
export const transactionParamSchema = z.object({
  id: z
    .string({ required_error: 'Transaction identifier is required' })
    .min(1, 'Transaction identifier cannot be empty'),
});

/**
 * Query schema for listing platform transactions with filtering and pagination.
 */
export const listTransactionsQuerySchema = z.object({
  status: z
    .enum(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'], {
      errorMap: () => ({ message: 'Status must be one of: PENDING, SUCCESS, FAILED, REFUNDED' }),
    })
    .optional(),
  startDate: z.string().datetime({ message: 'startDate must be a valid ISO 8601 date-time string' }).optional(),
  endDate: z.string().datetime({ message: 'endDate must be a valid ISO 8601 date-time string' }).optional(),
  organizerId: z.string().uuid('organizerId must be a valid UUID').optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1, 'Page must be greater than or equal to 1').default(1),
  limit: z.coerce.number().int().min(1).max(100, 'Limit cannot exceed 100').default(20),
});

/**
 * Query schema for organizer settlement aggregates.
 */
export const listSettlementsQuerySchema = z.object({
  from: z.string().datetime({ message: 'from must be a valid ISO 8601 date-time string' }).optional(),
  to: z.string().datetime({ message: 'to must be a valid ISO 8601 date-time string' }).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1, 'Page must be greater than or equal to 1').default(1),
  limit: z.coerce.number().int().min(1).max(100, 'Limit cannot exceed 100').default(20),
});

/**
 * Query schema for organizer settlement detailed breakdown.
 */
export const settlementDetailQuerySchema = z.object({
  from: z.string().datetime({ message: 'from must be a valid ISO 8601 date-time string' }).optional(),
  to: z.string().datetime({ message: 'to must be a valid ISO 8601 date-time string' }).optional(),
});

/**
 * Payload validation schema for updating platform commission fee percentage.
 */
export const updatePlatformFeeSchema = z.object({
  feePercent: z
    .number({ required_error: 'feePercent is required', invalid_type_error: 'feePercent must be a number' })
    .min(0, 'Platform fee percentage cannot be negative')
    .max(100, 'Platform fee percentage cannot exceed 100'),
  reason: z.string().trim().max(500, 'Reason must not exceed 500 characters').optional(),
});

/**
 * Query schema for searching and filtering platform audit logs.
 */
export const listAuditLogsQuerySchema = z.object({
  userId: z.string().uuid('userId must be a valid UUID').optional(),
  action: z.string().trim().max(100).optional(),
  entityType: z.string().trim().max(100).optional(),
  entityId: z.string().uuid('entityId must be a valid UUID').optional(),
  from: z.string().datetime({ message: 'from must be a valid ISO 8601 date-time string' }).optional(),
  to: z.string().datetime({ message: 'to must be a valid ISO 8601 date-time string' }).optional(),
  page: z.coerce.number().int().min(1, 'Page must be greater than or equal to 1').default(1),
  limit: z.coerce.number().int().min(1).max(100, 'Limit cannot exceed 100').default(20),
});

/**
 * Query schema for platform-wide payouts surveillance.
 */
export const listAdminPayoutsQuerySchema = z
  .object({
    status: z
      .enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'], {
        errorMap: () => ({ message: 'Status must be one of: PENDING, PROCESSING, COMPLETED, FAILED' }),
      })
      .optional(),
    organizerId: z.string().uuid('organizerId must be a valid UUID').optional(),
    search: z.string().trim().max(100).optional(),
    startDate: z.string().datetime({ message: 'startDate must be a valid ISO 8601 date-time string' }).optional(),
    endDate: z.string().datetime({ message: 'endDate must be a valid ISO 8601 date-time string' }).optional(),
    page: z.coerce.number().int().min(1, 'Page must be greater than or equal to 1').default(1),
    limit: z.coerce.number().int().min(1).max(100, 'Limit cannot exceed 100').default(20),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return new Date(data.endDate) >= new Date(data.startDate);
      }
      return true;
    },
    {
      message: 'endDate must be on or after startDate',
      path: ['endDate'],
    }
  );

/**
 * Validates route parameters identifying a platform payout.
 */
export const adminPayoutIdParamSchema = z.object({
  id: z
    .string({ required_error: 'Payout identifier is required' })
    .trim()
    .min(1, 'Payout identifier cannot be empty'),
});

/**
 * Payload validation schema for updating platform configuration settings such as minimum withdrawal.
 */
export const updatePlatformSettingsSchema = z.object({
  minPayoutAmount: z.coerce
    .number({ required_error: 'minPayoutAmount is required' })
    .min(0, 'Minimum payout amount must be greater than or equal to 0'),
});

export default {
  uuidParamSchema,
  transactionParamSchema,
  listTransactionsQuerySchema,
  listSettlementsQuerySchema,
  settlementDetailQuerySchema,
  updatePlatformFeeSchema,
  listAuditLogsQuerySchema,
  listAdminPayoutsQuerySchema,
  adminPayoutIdParamSchema,
  updatePlatformSettingsSchema,
};

