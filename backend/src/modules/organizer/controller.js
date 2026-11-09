import * as organizerService from './service.js';
import * as payoutWebhookHandler from './webhook.js';

/**
 * Handles POST /api/organizers/apply
 * Submits an organizer verification application.
 */
export async function apply(req, res, next) {
  try {
    const application = await organizerService.apply({
      userId: req.user.id,
      email: req.user.email,
      userRole: req.user.role,
      data: req.body,
      auditContext: req.auditContext,
    });

    res.status(201).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/organizers/application
 * Retrieves the current authenticated user's verification application.
 */
export async function getOwnApplication(req, res, next) {
  try {
    const application = await organizerService.getOwnApplication(req.user.id);
    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/organizers/applications
 * Lists applications with optional status filter and pagination (Admin only).
 */
export async function listApplications(req, res, next) {
  try {
    const { applications, meta } = await organizerService.listApplications(req.query);
    res.status(200).json({
      success: true,
      data: applications,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/organizers/applications/:id
 * Retrieves detailed information for a specific application (Admin only).
 */
export async function getApplicationById(req, res, next) {
  try {
    const application = await organizerService.getApplicationById(req.params.id);
    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/organizers/applications/:id/approve
 * Approves an application and promotes the user to ORGANIZER role (Admin only).
 */
export async function approveApplication(req, res, next) {
  try {
    const application = await organizerService.approveApplication(
      req.params.id,
      req.user.id,
      req.auditContext
    );
    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/organizers/applications/:id/reject
 * Rejects an application with a specified moderation reason (Admin only).
 */
export async function rejectApplication(req, res, next) {
  try {
    const application = await organizerService.rejectApplication(
      req.params.id,
      req.user.id,
      req.body.rejectionReason,
      req.auditContext
    );
    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/organizers/dashboard
 * Retrieves cross-event sales, ticket quantities, and financials for an organizer.
 */
export async function getDashboard(req, res, next) {
  try {
    const dashboard = await organizerService.getOrganizerDashboard(req.user);
    res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/:id/sales
 * Retrieves per-event sales figures, ticket tier breakdowns, and refund aggregates.
 */
export async function getEventSales(req, res, next) {
  try {
    const sales = await organizerService.getEventSales(
      req.params.id,
      req.user,
      req.query
    );
    res.status(200).json({
      success: true,
      data: sales,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/:id/attendees
 * Retrieves paginated attendee records with search and ticket status filtering.
 */
export async function getEventAttendees(req, res, next) {
  try {
    const { attendees, meta } = await organizerService.getEventAttendees(
      req.params.id,
      req.user,
      req.query
    );
    res.status(200).json({
      success: true,
      data: attendees,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/:id/attendees/export
 * Streams attendee data as a CSV download with UTF-8 BOM and formula injection protection.
 */
export async function exportEventAttendeesCsv(req, res, next) {
  try {
    await organizerService.streamAttendeesCsv(
      res,
      req.params.id,
      req.user,
      req.query
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/:id/analytics
 * Retrieves event analytical metrics including check-in rates, capacity utilization, and daily sales.
 */
export async function getEventAnalytics(req, res, next) {
  try {
    const analytics = await organizerService.getEventAnalytics(
      req.params.id,
      req.user,
      req.query
    );
    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/organizers/payouts/balance
 * Retrieves live payout balance and withdrawal limits.
 */
export async function getPayoutBalance(req, res, next) {
  try {
    const balance = await organizerService.getPayoutBalance(req.user.id);
    res.status(200).json({
      success: true,
      data: balance,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/organizers/payouts
 * Orders a payout disbursement with balance check and 3-phase gateway dispatch.
 */
export async function orderPayout(req, res, next) {
  try {
    const payout = await organizerService.orderPayout(req.user.id, req.body, {
      ipAddress: req.ip || req.socket?.remoteAddress,
      userAgent: req.get('user-agent'),
    });
    res.status(201).json({
      success: true,
      message: 'Payout request processed successfully',
      data: payout,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/organizers/payouts
 * Lists payouts requested by the authenticated organizer.
 */
export async function listPayouts(req, res, next) {
  try {
    const { payouts, meta } = await organizerService.listOrganizerPayouts(
      req.user.id,
      req.query
    );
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
 * Handles GET /api/organizers/payouts/:id
 * Retrieves full details for a single organizer payout.
 */
export async function getPayoutDetail(req, res, next) {
  try {
    const payout = await organizerService.getOrganizerPayoutDetail(
      req.user.id,
      req.params.id
    );
    res.status(200).json({
      success: true,
      data: payout,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/organizers/payouts/:id/verify
 * Re-verifies live gateway status for a pending or processing payout.
 */
export async function verifyPayout(req, res, next) {
  try {
    await organizerService.getOrganizerPayoutDetail(req.user.id, req.params.id);
    const payout = await organizerService.verifyPayoutStatus(req.params.id);
    res.status(200).json({
      success: true,
      data: payout,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/organizers/payouts/webhook
 * Processes incoming webhook notifications from the payment gateway for payouts.
 */
export async function handlePayoutWebhook(req, res, next) {
  try {
    const signature =
      req.headers['x-chapa-signature'] || req.headers['chapa-signature'];
    const result = await payoutWebhookHandler.handlePayoutWebhook({
      rawBody: req.rawBody,
      signature,
      payload: req.body,
    });
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  apply,
  getOwnApplication,
  listApplications,
  getApplicationById,
  approveApplication,
  rejectApplication,
  getDashboard,
  getEventSales,
  getEventAttendees,
  exportEventAttendeesCsv,
  getEventAnalytics,
  getPayoutBalance,
  orderPayout,
  listPayouts,
  getPayoutDetail,
  verifyPayout,
  handlePayoutWebhook,
};
