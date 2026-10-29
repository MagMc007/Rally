import { Router } from 'express';
import { requireAuth, optionalAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import * as ticketController from './controller.js';
import {
  eventIdParamSchema,
  ticketTypeIdParamSchema,
  createTicketTypeSchema,
  updateTicketTypeSchema,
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

export default ticketTypesRouter;
