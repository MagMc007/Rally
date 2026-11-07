import * as organizerService from './service.js';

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
};
