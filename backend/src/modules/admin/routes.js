import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import * as adminController from './controller.js';
import {
  listRefundsSchema,
  approveRefundSchema,
  rejectRefundSchema,
} from '../payments/validation.js';

export const adminRouter = Router();

// Enforce authentication and administrator authorization across all admin routes
adminRouter.use(requireAuth, requireRole('ADMIN'));

// 1. List refund requests (filterable by status)
adminRouter.get(
  '/refunds',
  validate(listRefundsSchema),
  adminController.listRefunds
);

// 2. Approve and process refund
adminRouter.post(
  '/refunds/:id/approve',
  validate(approveRefundSchema),
  adminController.approveRefund
);

// 3. Reject refund request
adminRouter.post(
  '/refunds/:id/reject',
  validate(rejectRefundSchema),
  adminController.rejectRefund
);

export default adminRouter;

