import * as ticketService from './service.js';

/**
 * Handles POST /api/events/:eventId/ticket-types
 * Creates a new ticket tier for an event.
 */
export async function createTicketType(req, res, next) {
  try {
    const ticketType = await ticketService.createTicketType({
      eventId: req.params.eventId,
      callerUser: req.user,
      data: req.body,
      auditContext: req.auditContext,
    });

    res.status(201).json({
      success: true,
      data: ticketType,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/:eventId/ticket-types
 * Lists ticket tiers configured for an event with availability information.
 */
export async function listTicketTypes(req, res, next) {
  try {
    const ticketTypes = await ticketService.listTicketTypes({
      eventId: req.params.eventId,
      callerUser: req.user,
    });

    res.status(200).json({
      success: true,
      data: ticketTypes,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/ticket-types/:id
 * Updates an existing ticket tier's attributes.
 */
export async function updateTicketType(req, res, next) {
  try {
    const ticketType = await ticketService.updateTicketType({
      id: req.params.id,
      callerUser: req.user,
      data: req.body,
      auditContext: req.auditContext,
    });

    res.status(200).json({
      success: true,
      data: ticketType,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles DELETE /api/ticket-types/:id
 * Removes an unsold ticket tier.
 */
export async function deleteTicketType(req, res, next) {
  try {
    await ticketService.deleteTicketType({
      id: req.params.id,
      callerUser: req.user,
      auditContext: req.auditContext,
    });

    res.status(200).json({
      success: true,
      data: {
        message: 'Ticket type deleted successfully',
      },
    });
  } catch (error) {
    next(error);
  }
}
