import { z } from 'zod';

/**
 * Validates route parameter containing event UUID.
 */
export const eventIdParamSchema = z.object({
  eventId: z.string().uuid('Invalid event ID format. Must be a valid UUID'),
});

/**
 * Validates route parameter containing ticket type UUID.
 */
export const ticketTypeIdParamSchema = z.object({
  id: z.string().uuid('Invalid ticket type ID format. Must be a valid UUID'),
});

/**
 * Validates ticket tier creation payload.
 */
export const createTicketTypeSchema = z.object({
  name: z
    .string({ required_error: 'Ticket type name is required' })
    .trim()
    .min(1, 'Ticket type name must not be empty')
    .max(100, 'Ticket type name must not exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must not exceed 1000 characters')
    .optional()
    .nullable(),
  price: z.coerce
    .number({ required_error: 'Price is required' })
    .min(0, 'Price must be greater than or equal to 0'),
  quantity: z.coerce
    .number({ required_error: 'Quantity is required' })
    .int('Quantity must be an integer')
    .min(1, 'Quantity must be at least 1'),
  purchaseLimit: z.coerce
    .number()
    .int('Purchase limit must be an integer')
    .min(1, 'Purchase limit must be at least 1')
    .optional()
    .nullable(),
});

/**
 * Validates ticket tier update payload.
 */
export const updateTicketTypeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Ticket type name must not be empty')
      .max(100, 'Ticket type name must not exceed 100 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must not exceed 1000 characters')
      .optional()
      .nullable(),
    price: z.coerce
      .number()
      .min(0, 'Price must be greater than or equal to 0')
      .optional(),
    quantity: z.coerce
      .number()
      .int('Quantity must be an integer')
      .min(1, 'Quantity must be at least 1')
      .optional(),
    purchaseLimit: z.coerce
      .number()
      .int('Purchase limit must be an integer')
      .min(1, 'Purchase limit must be at least 1')
      .optional()
      .nullable(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: 'At least one field must be provided to update',
    }
  );

export const ticketIdParamSchema = z.object({
  id: z.string().uuid('Invalid ticket ID format. Must be a valid UUID'),
});

/**
 * Validates query parameters for listing user tickets.
 */
export const listTicketsQuerySchema = z.object({
  status: z.enum(['VALID', 'USED', 'CANCELLED']).optional(),
  eventId: z.string().uuid('Invalid event ID format. Must be a valid UUID').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/**
 * Validates query parameters for ticket QR retrieval.
 */
export const ticketQrQuerySchema = z.object({
  allowUsed: z
    .preprocess((val) => {
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      if (typeof val === 'boolean') return val;
      return false;
    }, z.boolean())
    .default(false),
  format: z.enum(['json', 'png']).default('json'),
});

/**
 * Validates gate check-in scan payload (accepts signed qrToken or manual ticketCode fallback).
 */
export const checkInBodySchema = z
  .object({
    qrToken: z
      .string()
      .trim()
      .min(1, 'QR token must not be empty')
      .optional(),
    ticketCode: z
      .string()
      .trim()
      .min(1, 'Ticket code must not be empty')
      .optional(),
    eventId: z
      .string({ required_error: 'Event ID is required' })
      .uuid('Invalid event ID format. Must be a valid UUID'),
  })
  .refine((data) => Boolean(data.qrToken || data.ticketCode), {
    message: 'Either qrToken or ticketCode must be provided',
    path: ['qrToken'],
  });

export default {
  eventIdParamSchema,
  ticketTypeIdParamSchema,
  ticketIdParamSchema,
  createTicketTypeSchema,
  updateTicketTypeSchema,
  listTicketsQuerySchema,
  ticketQrQuerySchema,
  checkInBodySchema,
};
