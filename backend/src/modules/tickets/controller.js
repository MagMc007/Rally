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

/**
 * Handles GET /api/tickets
 * Retrieves a paginated list of tickets owned by the authenticated attendee.
 */
export async function listUserTickets(req, res, next) {
  try {
    const { tickets, meta } = await ticketService.listUserTickets({
      userId: req.user.id,
      query: req.query,
    });

    res.status(200).json({
      success: true,
      data: tickets,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/tickets/:id
 * Retrieves full details for a specific ticket pass.
 */
export async function getTicketById(req, res, next) {
  try {
    const ticket = await ticketService.getTicketById({
      userId: req.user.id,
      userRole: req.user.role,
      ticketId: req.params.id,
    });

    res.status(200).json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/tickets/:id/qr
 * Retrieves the signed QR code for an active ticket pass.
 * Supports JSON data-URL envelope or direct binary image/png rendering.
 */
export async function getTicketQr(req, res, next) {
  try {
    const allowUsed = req.query.allowUsed === true || req.query.allowUsed === 'true';
    const format = req.query.format || 'json';

    const qrResult = await ticketService.getTicketQr({
      userId: req.user.id,
      userRole: req.user.role,
      ticketId: req.params.id,
      allowUsed,
      format,
    });

    if (qrResult.format === 'png') {
      res.set('Content-Type', 'image/png');
      res.set('Content-Disposition', `inline; filename="ticket-${qrResult.ticketCode}.png"`);
      return res.send(qrResult.buffer);
    }

    res.status(200).json({
      success: true,
      data: qrResult,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/tickets/check-in
 * Validates cryptographic QR token or manual ticketCode fallback and atomically marks ticket as USED.
 */
export async function checkInTicket(req, res, next) {
  try {
    const result = await ticketService.checkInTicket({
      scannerUser: req.user,
      qrToken: req.body.qrToken,
      ticketCode: req.body.ticketCode,
      eventId: req.body.eventId,
      auditContext: req.auditContext,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

