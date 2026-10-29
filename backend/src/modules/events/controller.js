import * as eventService from './service.js';

/**
 * Handles POST /api/events
 * Creates a new event in DRAFT status for an organizer.
 */
export async function createEvent(req, res, next) {
  try {
    const event = await eventService.createEvent({
      organizerId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      data: req.body,
      auditContext: req.auditContext,
    });

    res.status(201).json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/:id
 * Retrieves public event details or owner/admin private event information.
 */
export async function getEventDetails(req, res, next) {
  try {
    const event = await eventService.getEventDetails(req.params.id, req.user);

    res.status(200).json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events
 * Discovers public events with filters or lists created events when ?mine=true.
 */
export async function discoverEvents(req, res, next) {
  try {
    const { events, meta } = await eventService.discoverEvents(req.query, req.user);

    res.status(200).json({
      success: true,
      data: events,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/events/:id
 * Modifies an existing event's details.
 */
export async function updateEvent(req, res, next) {
  try {
    const event = await eventService.updateEvent(
      req.params.id,
      req.user,
      req.body,
      req.auditContext
    );

    res.status(200).json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/events/:id/publish
 * Publishes an event, transitioning status from DRAFT to PUBLISHED.
 */
export async function publishEvent(req, res, next) {
  try {
    const event = await eventService.publishEvent(
      req.params.id,
      req.user,
      req.auditContext
    );

    res.status(200).json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/events/:id/cancel
 * Cancels an event and initiates cascade hooks within a transaction.
 */
export async function cancelEvent(req, res, next) {
  try {
    const event = await eventService.cancelEvent(
      req.params.id,
      req.user,
      req.body.cancellationReason,
      req.auditContext
    );

    res.status(200).json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles DELETE /api/events/:id
 * Deletes an event in DRAFT status.
 */
export async function deleteEvent(req, res, next) {
  try {
    const result = await eventService.deleteEvent(
      req.params.id,
      req.user,
      req.auditContext
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/events/:id/moderate
 * Applies an administrative moderation action to an event.
 */
export async function moderateEvent(req, res, next) {
  try {
    const event = await eventService.moderateEvent(
      req.params.id,
      req.user,
      {
        action: req.body.action,
        reason: req.body.reason,
      },
      req.auditContext
    );

    res.status(200).json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/moderation
 * Lists events requiring administrative moderation.
 */
export async function listModerationEvents(req, res, next) {
  try {
    const { events, meta } = await eventService.listModerationEvents(req.query);

    res.status(200).json({
      success: true,
      data: events,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  createEvent,
  getEventDetails,
  discoverEvents,
  updateEvent,
  publishEvent,
  cancelEvent,
  deleteEvent,
  moderateEvent,
  listModerationEvents,
};
