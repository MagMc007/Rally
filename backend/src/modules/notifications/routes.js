import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { notificationsController } from './controller.js';
import { sendTestNotificationSchema } from './validation.js';

export const notificationsRouter = Router();

/**
 * Enqueue test email notification (Admin only, non-production)
 */
notificationsRouter.post(
  '/test',
  requireAuth,
  requireRole('ADMIN'),
  validate({ body: sendTestNotificationSchema }),
  notificationsController.sendTest
);
