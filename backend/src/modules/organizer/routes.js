import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import * as organizerController from './controller.js';
import {
  applySchema,
  listApplicationsQuerySchema,
  applicationIdParamSchema,
  rejectSchema,
} from './validation.js';

export const organizerRouter = Router();

// 1. Submit organizer verification application (Authenticated User)
organizerRouter.post(
  '/apply',
  requireAuth,
  validate({ body: applySchema }),
  organizerController.apply
);

// 2. Retrieve own verification application (Authenticated User)
organizerRouter.get(
  '/application',
  requireAuth,
  organizerController.getOwnApplication
);

// 3. List verification applications with filters and pagination (Admin only)
organizerRouter.get(
  '/applications',
  requireAuth,
  requireRole('ADMIN'),
  validate({ query: listApplicationsQuerySchema }),
  organizerController.listApplications
);

// 4. View a single verification application details (Admin only)
organizerRouter.get(
  '/applications/:id',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: applicationIdParamSchema }),
  organizerController.getApplicationById
);

// 5. Approve verification application and promote role (Admin only)
organizerRouter.patch(
  '/applications/:id/approve',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: applicationIdParamSchema }),
  organizerController.approveApplication
);

// 6. Reject verification application with reason (Admin only)
organizerRouter.patch(
  '/applications/:id/reject',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: applicationIdParamSchema, body: rejectSchema }),
  organizerController.rejectApplication
);

// 7. Retrieve organizer dashboard metrics and totals across all events (Organizer or Admin)
organizerRouter.get(
  '/dashboard',
  requireAuth,
  requireRole('ORGANIZER'),
  organizerController.getDashboard
);

export default organizerRouter;
