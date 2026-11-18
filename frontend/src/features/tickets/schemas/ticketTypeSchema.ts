import { z } from 'zod';

/**
 * Decimal price string pattern matching non-negative amounts with up to 2 decimal places.
 * Accepts "0", "0.00", "50", "450.5", "1800.00", etc.
 */
const PRICE_REGEX = /^(0|[1-9]\d*)(\.\d{1,2})?$/;

/**
 * Validates ticket tier creation payload.
 */
export const createTicketTypeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Tier name must not be empty')
    .max(100, 'Tier name must not exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must not exceed 1000 characters')
    .optional()
    .nullable()
    .or(z.literal('')),
  price: z
    .string()
    .trim()
    .min(1, 'Price is required')
    .regex(PRICE_REGEX, 'Price must be a valid non-negative number with at most 2 decimal places')
    .refine((val) => Number(val) >= 0, {
      message: 'Price must be greater than or equal to 0',
    }),
  quantity: z
    .coerce
    .number()
    .int('Quantity must be an integer')
    .min(1, 'Quantity must be at least 1'),
  purchaseLimit: z
    .coerce
    .number()
    .int('Purchase limit must be an integer')
    .min(1, 'Purchase limit must be at least 1')
    .optional()
    .nullable(),
});

export type CreateTicketTypeFormValues = z.infer<typeof createTicketTypeSchema>;

/**
 * Validates ticket tier update payload.
 */
export const updateTicketTypeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Tier name must not be empty')
      .max(100, 'Tier name must not exceed 100 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must not exceed 1000 characters')
      .optional()
      .nullable()
      .or(z.literal('')),
    price: z
      .string()
      .trim()
      .regex(PRICE_REGEX, 'Price must be a valid non-negative number with at most 2 decimal places')
      .refine((val) => Number(val) >= 0, {
        message: 'Price must be greater than or equal to 0',
      })
      .optional(),
    quantity: z
      .coerce
      .number()
      .int('Quantity must be an integer')
      .min(1, 'Quantity must be at least 1')
      .optional(),
    purchaseLimit: z
      .coerce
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

export type UpdateTicketTypeFormValues = z.infer<typeof updateTicketTypeSchema>;
