import { z } from 'zod';

/**
 * Validation schema for updating user profile information.
 * Enforces non-empty name and lowercase alphanumeric username syntax.
 */
export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Full name cannot be empty')
    .max(255, 'Full name cannot exceed 255 characters'),
  username: z
    .string()
    .trim()
    .transform((val) => val.toLowerCase())
    .refine(
      (val) => val === '' || (val.length >= 3 && val.length <= 30),
      { message: 'Username must be between 3 and 30 characters' }
    )
    .refine(
      (val) => val === '' || /^[a-z0-9_]+$/.test(val),
      { message: 'Username may only contain lowercase letters, numbers, and underscores' }
    )
    .optional(),
});

export type ProfileFormData = z.infer<typeof profileSchema>;

