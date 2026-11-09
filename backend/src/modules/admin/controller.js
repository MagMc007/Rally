import * as paymentService from '../payments/service.js';
import * as adminService from './service.js';

/**
 * Handles GET /api/admin/dashboard
 * Retrieves executive platform overview and operational summary metrics.
 */
export async function getDashboard(req, res, next) {
  try {
    const dashboard = await adminService.getDashboardOverview();

    res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/transactions
 * Lists platform transactions with optional filters and pagination.
 */
export async function listTransactions(req, res, next) {
  try {
    const { transactions, meta } = await adminService.listTransactions(req.query);

    res.status(200).json({
      success: true,
      data: transactions,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/transactions/:id
 * Retrieves comprehensive transaction details by UUID or transaction reference.
 */
export async function getTransactionDetail(req, res, next) {
  try {
    const transaction = await adminService.getTransactionDetail(req.params.id);

    res.status(200).json({
      success: true,
      data: transaction,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/refunds
 * Lists all refund requests with optional status filtering and pagination.
 */
export async function listRefunds(req, res, next) {
  try {
    const { status, page, limit } = req.query;
    const { refunds, meta } = await paymentService.listRefunds({
      status,
      page,
      limit,
    });

    res.status(200).json({
      success: true,
      data: refunds,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/admin/refunds/:id/approve
 * Approves a refund request and executes remote gateway payout.
 */
export async function approveRefund(req, res, next) {
  try {
    const refund = await paymentService.approveRefund({
      refundId: req.params.id,
      adminUser: req.user,
      auditContext: req.auditContext,
    });

    res.status(200).json({
      success: true,
      data: refund,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/admin/refunds/:id/reject
 * Rejects a refund request with a mandatory reason.
 */
export async function rejectRefund(req, res, next) {
  try {
    const refund = await paymentService.rejectRefund({
      refundId: req.params.id,
      adminUser: req.user,
      rejectionReason: req.body.rejectionReason,
      auditContext: req.auditContext,
    });

    res.status(200).json({
      success: true,
      data: refund,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/settlements
 * Retrieves organizer settlements overview across completed events.
 */
export async function listSettlements(req, res, next) {
  try {
    const { settlements, meta } = await adminService.getOrganizerSettlements(req.query);

    res.status(200).json({
      success: true,
      data: settlements,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/settlements/:id
 * Retrieves detailed event-level settlement breakdown for an organizer.
 */
export async function getSettlementDetail(req, res, next) {
  try {
    const settlement = await adminService.getOrganizerSettlementDetail(req.params.id, req.query);

    res.status(200).json({
      success: true,
      data: settlement,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/platform-fees
 * Retrieves current platform commission rate, total collections, and adjustment history.
 */
export async function getPlatformFees(req, res, next) {
  try {
    const feeConfig = await adminService.getPlatformFees();

    res.status(200).json({
      success: true,
      data: feeConfig,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/admin/platform-fees
 * Updates the platform commission percentage rate and records an audit log.
 */
export async function updatePlatformFee(req, res, next) {
  try {
    const updated = await adminService.updatePlatformFee({
      feePercent: req.body.feePercent,
      reason: req.body.reason,
      adminUser: req.user,
      auditContext: req.auditContext,
    });

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/audit-logs
 * Queries immutable platform audit logs with filtering and pagination.
 */
export async function listAuditLogs(req, res, next) {
  try {
    const { logs, meta } = await adminService.listAuditLogs(req.query);

    res.status(200).json({
      success: true,
      data: logs,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/audit-logs/:id
 * Retrieves a single audit log entry by its UUID.
 */
export async function getAuditLogById(req, res, next) {
  try {
    const log = await adminService.getAuditLogById(req.params.id);

    res.status(200).json({
      success: true,
      data: log,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/payouts
 * Read-only surveillance query listing all payouts across the platform.
 */
export async function listPayouts(req, res, next) {
  try {
    const { payouts, meta } = await adminService.listPlatformPayouts(req.query);

    res.status(200).json({
      success: true,
      data: payouts,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/admin/payouts/:id
 * Read-only detailed inspection of a platform payout record.
 */
export async function getPayoutDetail(req, res, next) {
  try {
    const payout = await adminService.getPlatformPayoutDetail(req.params.id);

    res.status(200).json({
      success: true,
      data: payout,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/admin/platform-settings
 * Updates platform-wide configuration settings such as minimum withdrawal threshold.
 */
export async function updatePlatformSettings(req, res, next) {
  try {
    const settings = await adminService.updatePlatformSettings(req.body, {
      actorId: req.user.id,
      ipAddress: req.ip || req.socket?.remoteAddress,
    });

    res.status(200).json({
      success: true,
      message: 'Platform settings updated successfully',
      data: settings,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  getDashboard,
  listTransactions,
  getTransactionDetail,
  listRefunds,
  approveRefund,
  rejectRefund,
  listSettlements,
  getSettlementDetail,
  getPlatformFees,
  updatePlatformFee,
  listAuditLogs,
  getAuditLogById,
  listPayouts,
  getPayoutDetail,
  updatePlatformSettings,
};
