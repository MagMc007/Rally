import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import {
  organizerApplyLimiter,
  payoutOrderLimiter,
  verifyWebhookIp,
} from '../../middleware/rateLimit.js';
import * as organizerController from './controller.js';
import {
  applySchema,
  listApplicationsQuerySchema,
  applicationIdParamSchema,
  rejectSchema,
  orderPayoutSchema,
  listPayoutsQuerySchema,
  payoutIdParamSchema,
} from './validation.js';

export const organizerRouter = Router();

// 1. Submit organizer verification application (Authenticated User)
organizerRouter.post(
  '/apply',
  requireAuth,
  organizerApplyLimiter,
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

// 8. Public / Gateway Payout Webhook Callback (Cryptographically verified via HMAC signature)
organizerRouter.post(
  '/payouts/webhook',
  verifyWebhookIp,
  organizerController.handlePayoutWebhook
);

// 9. Retrieve live organizer payout balance and withdrawal availability
organizerRouter.get(
  '/payouts/balance',
  requireAuth,
  requireRole('ORGANIZER'),
  organizerController.getPayoutBalance
);

// 10. Order a self-service payout disbursement
organizerRouter.post(
  '/payouts',
  requireAuth,
  requireRole('ORGANIZER'),
  payoutOrderLimiter,
  validate({ body: orderPayoutSchema }),
  organizerController.orderPayout
);

// 11. List organizer payouts with status and date filtering
organizerRouter.get(
  '/payouts',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ query: listPayoutsQuerySchema }),
  organizerController.listPayouts
);

// 12. View single organizer payout details
organizerRouter.get(
  '/payouts/:id',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: payoutIdParamSchema }),
  organizerController.getPayoutDetail
);

// 13. Re-verify live gateway transfer status
organizerRouter.post(
  '/payouts/:id/verify',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: payoutIdParamSchema }),
  organizerController.verifyPayout
);

export default organizerRouter;
