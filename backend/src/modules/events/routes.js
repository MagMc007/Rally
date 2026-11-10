import { Router } from 'express';
import { requireAuth, optionalAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { discoveryLimiter } from '../../middleware/rateLimit.js';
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
import * as organizerController from '../organizer/controller.js';
import {
  eventSalesQuerySchema,
  eventAttendeesQuerySchema,
  eventAttendeesExportQuerySchema,
  eventAnalyticsQuerySchema,
} from '../organizer/validation.js';

export const eventsRouter = Router();

// Sub-router for event ticket tiers (/api/events/:eventId/ticket-types)
eventsRouter.use('/:eventId/ticket-types', eventTicketTypesRouter);

// 1. Discover public events or filter own created events (Public or Authenticated)
eventsRouter.get(
  '/',
  discoveryLimiter,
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
  discoveryLimiter,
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

// 10. Per-event sales breakdown, tier metrics, and refunds (Organizer owner or Admin)
eventsRouter.get(
  '/:id/sales',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema, query: eventSalesQuerySchema }),
  organizerController.getEventSales
);

// 11. Export attendee roster as CSV (Organizer owner or Admin)
eventsRouter.get(
  '/:id/attendees/export',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema, query: eventAttendeesExportQuerySchema }),
  organizerController.exportEventAttendeesCsv
);

// 12. Paginated attendee list with search and filters (Organizer owner or Admin)
eventsRouter.get(
  '/:id/attendees',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema, query: eventAttendeesQuerySchema }),
  organizerController.getEventAttendees
);

// 13. Event sales analytics, check-in rates, and daily buckets (Organizer owner or Admin)
eventsRouter.get(
  '/:id/analytics',
  requireAuth,
  requireRole('ORGANIZER'),
  validate({ params: eventIdParamSchema, query: eventAnalyticsQuerySchema }),
  organizerController.getEventAnalytics
);

export default eventsRouter;
