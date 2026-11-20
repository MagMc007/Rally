import { z } from 'zod';

/** Maximum number of tickets accepted on a single order, matching the backend cap. */
export const MAX_ORDER_QUANTITY = 10;

/**
 * Validates the payload used to create an order and reserve a ticket hold.
 * Per-tier availability and per-user limits are enforced by the backend.
 */
export const createOrderSchema = z.object({
  ticketTypeId: z.string().uuid('Invalid ticket tier ID format'),
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .min(1, 'Quantity must be at least 1')
    .max(MAX_ORDER_QUANTITY, `Maximum order quantity is ${MAX_ORDER_QUANTITY} tickets`),
});

export type CreateOrderFormValues = z.infer<typeof createOrderSchema>;
