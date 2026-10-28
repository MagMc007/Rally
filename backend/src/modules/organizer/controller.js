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

export default {
  apply,
  getOwnApplication,
  listApplications,
  getApplicationById,
  approveApplication,
  rejectApplication,
};
