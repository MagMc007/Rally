import { Router } from 'express';
import { requireAuth, optionalAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import * as eventController from './controller.js';
import {
  createEventSchema,
  updateEventSchema,
  cancelEventSchema,
  moderateEventSchema,
  listEventsQuerySchema,
  listModerationQuerySchema,
  eventIdParamSchema,
} from './validation.js';
import { eventTicketTypesRouter } from '../tickets/routes.js';

export const eventsRouter = Router();

// Sub-router for event ticket tiers (/api/events/:eventId/ticket-types)
eventsRouter.use('/:eventId/ticket-types', eventTicketTypesRouter);

// 1. Discover public events or filter own created events (Public or Authenticated)
eventsRouter.get(
  '/',
  optionalAuth,
  validate({ query: listEventsQuerySchema }),
  eventController.discoverEvents
);

// 2. Create a new event in DRAFT status (Organizer only)
eventsRouter.post(
  '/',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ body: createEventSchema }),
  eventController.createEvent
);

// 3. List events requiring administrative moderation (Admin only)
// NOTE: Must be registered before '/:id' to avoid route collision with event UUID parameter.
eventsRouter.get(
  '/moderation',
  requireAuth,
  requireRole('ADMIN'),
  validate({ query: listModerationQuerySchema }),
  eventController.listModerationEvents
);

// 4. Retrieve event details (Public or Authenticated)
eventsRouter.get(
  '/:id',
  optionalAuth,
  validate({ params: eventIdParamSchema }),
  eventController.getEventDetails
);

// 5. Edit event details (Organizer owner or Admin)
eventsRouter.patch(
  '/:id',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema, body: updateEventSchema }),
  eventController.updateEvent
);

// 6. Delete event in DRAFT status (Organizer owner or Admin)
eventsRouter.delete(
  '/:id',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema }),
  eventController.deleteEvent
);

// 7. Publish event (Organizer owner or Admin)
eventsRouter.post(
  '/:id/publish',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema }),
  eventController.publishEvent
);

// 8. Cancel event (Organizer owner or Admin)
eventsRouter.post(
  '/:id/cancel',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema, body: cancelEventSchema }),
  eventController.cancelEvent
);

// 9. Moderate event status (Admin only)
eventsRouter.post(
  '/:id/moderate',
  requireAuth,
  requireRole('ADMIN'),
  validate({ params: eventIdParamSchema, body: moderateEventSchema }),
  eventController.moderateEvent
);

export default eventsRouter;
