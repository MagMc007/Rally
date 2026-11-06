import * as paymentService from './service.js';
import * as webhookHandler from './webhook.js';

/**
 * Handles POST /api/payments
 * Initiates hosted checkout on Chapa for a pending order hold.
 */
export async function initiatePayment(req, res, next) {
  try {
    const payment = await paymentService.initiatePayment({
      userId: req.user.id,
      email: req.user.email,
      name: req.user.name,
      orderId: req.body.orderId,
      auditContext: req.auditContext,
    });

    res.status(201).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/payments/:id
 * Retrieves the status and transaction details of a payment.
 */
export async function getPaymentById(req, res, next) {
  try {
    const payment = await paymentService.getPaymentById({
      userId: req.user.id,
      userRole: req.user.role,
      paymentId: req.params.id,
    });

    res.status(200).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/payments/webhook
 * Receives and processes asynchronous webhook callbacks from the Chapa gateway.
 */
export async function handleWebhook(req, res, next) {
  try {
    const signature =
      req.headers['x-chapa-signature'] || req.headers['chapa-signature'];

    const result = await webhookHandler.handleChapaWebhook({
      rawBody: req.rawBody,
      signature,
      payload: req.body,
    });

    res.status(200).json({
      success: true,
      data: result.result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/payments/:id/refund
 * Requests a customer refund or executes an immediate administrative refund.
 */
export async function requestOrDirectRefund(req, res, next) {
  try {
    const paymentId = req.params.id;
    const { reason } = req.body;

    if (req.user.role === 'ADMIN') {
      const result = await paymentService.directRefund({
        paymentId,
        adminUser: req.user,
        reason,
        auditContext: req.auditContext,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    }

    const result = await paymentService.requestRefund({
      paymentId,
      callerUser: req.user,
      reason,
      auditContext: req.auditContext,
    });

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  initiatePayment,
  getPaymentById,
  handleWebhook,
  requestOrDirectRefund,
};
