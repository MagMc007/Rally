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

export default {
  applySchema,
  listApplicationsQuerySchema,
  applicationIdParamSchema,
  rejectSchema,
};
