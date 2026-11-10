import { Router } from 'express';
import { requireAuth, optionalAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { discoveryLimiter, checkInLimiter } from '../../middleware/rateLimit.js';
import * as ticketController from './controller.js';
import {
  eventIdParamSchema,
  ticketTypeIdParamSchema,
  ticketIdParamSchema,
  createTicketTypeSchema,
  updateTicketTypeSchema,
  listTicketsQuerySchema,
  ticketQrQuerySchema,
  checkInBodySchema,
} from './validation.js';

/**
 * Nested router for event-specific ticket tier endpoints (/api/events/:eventId/ticket-types).
 */
export const eventTicketTypesRouter = Router({ mergeParams: true });

// 1. Create a ticket tier for an event (Organizer owner or Admin)
eventTicketTypesRouter.post(
  '/',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema, body: createTicketTypeSchema }),
  ticketController.createTicketType
);

// 2. List ticket tiers for an event (Public for published events, Owner/Admin for draft)
eventTicketTypesRouter.get(
  '/',
  discoveryLimiter,
  optionalAuth,
  validate({ params: eventIdParamSchema }),
  ticketController.listTicketTypes
);

/**
 * Router for ticket tier resource operations by primary ID (/api/ticket-types/:id).
 */
export const ticketTypesRouter = Router();

// 3. Edit ticket tier attributes (Organizer owner or Admin)
ticketTypesRouter.patch(
  '/:id',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: ticketTypeIdParamSchema, body: updateTicketTypeSchema }),
  ticketController.updateTicketType
);

// 4. Delete an unsold ticket tier (Organizer owner or Admin)
ticketTypesRouter.delete(
  '/:id',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: ticketTypeIdParamSchema }),
  ticketController.deleteTicketType
);

/**
 * Router for attendee tickets and organizer check-in operations (/api/tickets).
 */
export const ticketsRouter = Router();

// 5. List attendee's purchased tickets
ticketsRouter.get(
  '/',
  requireAuth,
  validate({ query: listTicketsQuerySchema }),
  ticketController.listUserTickets
);

// 6. Gate check-in scan (Organizer / Gate Staff)
ticketsRouter.post(
  '/check-in',
  requireAuth,
  requireRole('ORGANIZER'),
  checkInLimiter,
  validate({ body: checkInBodySchema }),
  ticketController.checkInTicket
);

// 7. Get ticket details by ID
ticketsRouter.get(
  '/:id',
  requireAuth,
  validate({ params: ticketIdParamSchema }),
  ticketController.getTicketById
);

// 8. Get ticket QR code
ticketsRouter.get(
  '/:id/qr',
  requireAuth,
  validate({ params: ticketIdParamSchema, query: ticketQrQuerySchema }),
  ticketController.getTicketQr
);

export default {
  eventTicketTypesRouter,
  ticketTypesRouter,
  ticketsRouter,
};

