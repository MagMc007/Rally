import { z } from 'zod';
import { VERIFICATION_STATUSES, PAYOUT_STATUSES } from './constants.js';

export const applySchema = z.object({
  businessName: z
    .string({ required_error: 'Business or organization name is required' })
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(255, 'Business name must not exceed 255 characters'),
  phone: z
    .string()
    .trim()
    .max(50, 'Phone number must not exceed 50 characters')
    .optional()
    .nullable(),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must not exceed 2000 characters')
    .optional()
    .nullable(),
  documentUrl: z
    .string()
    .trim()
    .url('Document URL must be a valid URL')
    .optional()
    .nullable()
    .or(z.literal('')),
});

export const listApplicationsQuerySchema = z.object({
  status: z.enum(VERIFICATION_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const applicationIdParamSchema = z.object({
  id: z.string().uuid('Invalid application ID format. Must be a valid UUID'),
});

export const rejectSchema = z.object({
  rejectionReason: z
    .string({ required_error: 'Rejection reason is required' })
    .trim()
    .min(5, 'Rejection reason must be at least 5 characters')
    .max(1000, 'Rejection reason must not exceed 1000 characters'),
});

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format. Must be a valid UUID'),
});

export const eventSalesQuerySchema = z
  .object({
    from: z.string().datetime({ message: 'From date must be a valid ISO 8601 datetime' }).optional(),
    to: z.string().datetime({ message: 'To date must be a valid ISO 8601 datetime' }).optional(),
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return new Date(data.to) >= new Date(data.from);
      }
      return true;
    },
    {
      message: 'To date must be on or after from date',
      path: ['to'],
    }
  );

export const eventAttendeesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  ticketTypeId: z.string().uuid('Invalid ticket tier ID format').optional(),
  status: z.enum(['VALID', 'USED', 'CANCELLED']).optional(),
  checkedIn: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((val) => val === true || val === 'true')
    .optional(),
});

export const eventAttendeesExportQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  ticketTypeId: z.string().uuid('Invalid ticket tier ID format').optional(),
  status: z.enum(['VALID', 'USED', 'CANCELLED']).optional(),
  checkedIn: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((val) => val === true || val === 'true')
    .optional(),
});

export const eventAnalyticsQuerySchema = z
  .object({
    from: z.string().datetime({ message: 'From date must be a valid ISO 8601 datetime' }).optional(),
    to: z.string().datetime({ message: 'To date must be a valid ISO 8601 datetime' }).optional(),
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return new Date(data.to) >= new Date(data.from);
      }
      return true;
    },
    {
      message: 'To date must be on or after from date',
      path: ['to'],
    }
  );

/**
 * Validates self-service payout request submission by an organizer.
 */
export const orderPayoutSchema = z.object({
  amount: z.coerce
    .number({ required_error: 'Payout amount is required' })
    .positive('Payout amount must be greater than 0'),
  bankCode: z
    .string()
    .trim()
    .max(50, 'Bank code must not exceed 50 characters')
    .optional()
    .nullable(),
  bankSlug: z
    .string()
    .trim()
    .max(50, 'Bank slug must not exceed 50 characters')
    .optional()
    .nullable(),
  bankName: z
    .string({ required_error: 'Bank name is required' })
    .trim()
    .min(2, 'Bank name must be at least 2 characters')
    .max(100, 'Bank name must not exceed 100 characters'),
  accountNumber: z
    .string({ required_error: 'Account number is required' })
    .trim()
    .min(4, 'Account number must be at least 4 characters')
    .max(50, 'Account number must not exceed 50 characters'),
  accountName: z
    .string({ required_error: 'Account name is required' })
    .trim()
    .min(2, 'Account holder name must be at least 2 characters')
    .max(100, 'Account holder name must not exceed 100 characters'),
});

/**
 * Validates query filters and pagination for organizer payouts listing.
 */
export const listPayoutsQuerySchema = z
  .object({
    status: z
      .enum(PAYOUT_STATUSES, {
        errorMap: () => ({ message: `Status must be one of: ${PAYOUT_STATUSES.join(', ')}` }),
      })
      .optional(),
    from: z.string().datetime({ message: 'From date must be a valid ISO 8601 datetime' }).optional(),
    to: z.string().datetime({ message: 'To date must be a valid ISO 8601 datetime' }).optional(),
    page: z.coerce.number().int().min(1, 'Page must be greater than or equal to 1').default(1),
    limit: z.coerce.number().int().min(1).max(100, 'Limit cannot exceed 100').default(20),
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return new Date(data.to) >= new Date(data.from);
      }
      return true;
    },
    {
      message: 'To date must be on or after from date',
      path: ['to'],
    }
  );

/**
 * Validates route parameters containing payout UUID or reference.
 */
export const payoutIdParamSchema = z.object({
  id: z
    .string({ required_error: 'Payout identifier is required' })
    .trim()
    .min(1, 'Payout identifier cannot be empty'),
});

export default {
  applySchema,
  listApplicationsQuerySchema,
  applicationIdParamSchema,
  rejectSchema,
  eventIdParamSchema,
  eventSalesQuerySchema,
  eventAttendeesQuerySchema,
  eventAttendeesExportQuerySchema,
  eventAnalyticsQuerySchema,
  orderPayoutSchema,
  listPayoutsQuerySchema,
  payoutIdParamSchema,
};
