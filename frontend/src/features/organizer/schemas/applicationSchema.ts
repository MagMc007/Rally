import { z } from 'zod';

/**
 * Validation schema for submitting an organizer verification application or reapplying after rejection.
 * Enforces business name, contact phone, description, and HTTPS protocol constraint on supporting documents.
 */
export const applicationSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Business or organization name must be at least 2 characters')
    .max(255, 'Business or organization name cannot exceed 255 characters'),
  phone: z
    .string()
    .trim()
    .min(1, 'Contact phone number is required')
    .max(50, 'Phone number cannot exceed 50 characters'),
  description: z
    .string()
    .trim()
    .min(1, 'Event or organization description is required')
    .max(2000, 'Description cannot exceed 2000 characters'),
  documentUrl: z
    .string()
    .trim()
    .min(1, 'Supporting document URL is required')
    .refine(
      (val) => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(val),
      { message: 'Document URL must be a valid secure URL starting with https://' }
    ),
});

export type OrganizerApplicationFormData = z.infer<typeof applicationSchema>;
