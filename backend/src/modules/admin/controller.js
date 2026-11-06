import * as paymentService from '../payments/service.js';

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

export default {
  listRefunds,
  approveRefund,
  rejectRefund,
};

