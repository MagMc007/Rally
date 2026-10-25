import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name must not be empty').max(255, 'Name too long').optional(),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username must not exceed 30 characters')
      .regex(/^[a-z0-9_]+$/i, 'Username may only contain letters, numbers, and underscores')
      .transform((val) => val.toLowerCase())
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.username !== undefined, {
    message: 'At least one field (name or username) must be provided to update',
  });

export const updateRoleSchema = z.object({
  role: z.enum(['USER', 'ORGANIZER', 'ADMIN'], {
    required_error: 'Role is required',
    invalid_type_error: "Role must be one of 'USER', 'ORGANIZER', or 'ADMIN'",
  }),
});

export const listUsersQuerySchema = z.object({
  role: z.enum(['USER', 'ORGANIZER', 'ADMIN']).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const userIdParamSchema = z.object({
  id: z.string().uuid('Invalid user ID format. Must be a valid UUID'),
});

export default {
  updateProfileSchema,
  updateRoleSchema,
  listUsersQuerySchema,
  userIdParamSchema,
};
