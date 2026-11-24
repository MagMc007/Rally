import { z } from 'zod';

/**
 * Validates the gate check-in request body before it reaches the API layer.
 * The scanner supplies a signed token together with the event being served.
 */
export const checkInSchema = z.object({
  qrToken: z.string().trim().min(1, 'QR token must not be empty'),
  eventId: z.string().uuid('Invalid event ID format. Must be a valid UUID'),
});

/** Inferred shape of a validated check-in request. */
export type CheckInFormValues = z.infer<typeof checkInSchema>;
