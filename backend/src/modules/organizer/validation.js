import { z } from 'zod';
import { VERIFICATION_STATUSES } from './constants.js';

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
};
