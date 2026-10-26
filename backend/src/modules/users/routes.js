import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { usersController } from './controller.js';
import {
  updateProfileSchema,
  updateRoleSchema,
  listUsersQuerySchema,
  userIdParamSchema,
} from './validation.js';

export const usersRouter = Router();

// 1. List users (Admin only)
usersRouter.get(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validate({ query: listUsersQuerySchema }),
  usersController.listUsers
);

// 2. Authenticated user's own profile routes
usersRouter.get('/me', requireAuth, usersController.getMe);
usersRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  usersController.updateMe
);

// 3. Public user profile route
usersRouter.get(
  '/:id',
  validate({ params: userIdParamSchema }),
  usersController.getPublicUser
);

// 4. Update user role (Admin only)
usersRouter.patch(
  '/:id/role',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: userIdParamSchema, body: updateRoleSchema }),
  usersController.updateRole
);

export default usersRouter;
