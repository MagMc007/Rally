import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import * as adminController from './controller.js';
import {
  listTransactionsQuerySchema,
  transactionParamSchema,
  listSettlementsQuerySchema,
  settlementDetailQuerySchema,
  updatePlatformFeeSchema,
  listAuditLogsQuerySchema,
  uuidParamSchema,
} from './validation.js';
import {
  listRefundsSchema,
  approveRefundSchema,
  rejectRefundSchema,
} from '../payments/validation.js';

export const adminRouter = Router();

// Enforce authentication and administrator authorization across all admin routes
adminRouter.use(requireAuth, requireRole('ADMIN'));

// 1. Executive Platform Overview Dashboard
adminRouter.get(
  '/dashboard',
  adminController.getDashboard
);

// 2. Platform Transactions Ledger
adminRouter.get(
  '/transactions',
  validate({ query: listTransactionsQuerySchema }),
  adminController.listTransactions
);

// 3. Platform Transaction Detail View
adminRouter.get(
  '/transactions/:id',
  validate({ params: transactionParamSchema }),
  adminController.getTransactionDetail
);

// 4. List Refund Requests (filterable by status)
adminRouter.get(
  '/refunds',
  validate(listRefundsSchema),
  adminController.listRefunds
);

// 5. Approve and Process Refund
adminRouter.post(
  '/refunds/:id/approve',
  validate(approveRefundSchema),
  adminController.approveRefund
);

// 6. Reject Refund Request
adminRouter.post(
  '/refunds/:id/reject',
  validate(rejectRefundSchema),
  adminController.rejectRefund
);

// 7. Organizer Settlements Overview
adminRouter.get(
  '/settlements',
  validate({ query: listSettlementsQuerySchema }),
  adminController.listSettlements
);

// 8. Organizer Settlement Detail
adminRouter.get(
  '/settlements/:id',
  validate({ params: uuidParamSchema, query: settlementDetailQuerySchema }),
  adminController.getSettlementDetail
);

// 9. Platform Fee Configuration & Collections
adminRouter.get(
  '/platform-fees',
  adminController.getPlatformFees
);

// 10. Update Platform Fee Rate
adminRouter.patch(
  '/platform-fees',
  validate({ body: updatePlatformFeeSchema }),
  adminController.updatePlatformFee
);

// 11. Search Platform Audit Logs
adminRouter.get(
  '/audit-logs',
  validate({ query: listAuditLogsQuerySchema }),
  adminController.listAuditLogs
);

// 12. Single Audit Log Detail
adminRouter.get(
  '/audit-logs/:id',
  validate({ params: uuidParamSchema }),
  adminController.getAuditLogById
);

export default adminRouter;
