import { env } from '../../config/env.js';
import { withTransaction } from '../../database/client.js';
import {
  NotFoundError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from '../../utils/errors.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';
import {
  EVENT_STATUS,
  MODERATION_STATUS,
  MODERATION_ACTIONS,
  DISCOVERY_DEFAULTS,
} from './constants.js';
import * as eventRepository from './repository.js';
import * as usersRepository from '../users/repository.js';
import * as ticketRepository from '../tickets/repository.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import { notify } from '../notifications/service.js';
import { logger } from '../../utils/logger.js';
import { Prisma } from '@prisma/client';

/**
 * Registry of external milestone event cancellation subscribers.
 * Subsequent milestones (M8 orders, M10 tickets, M11 refunds, M4 notifications)
 * can register transactional callbacks here.
 */
const cancellationSubscribers = [];

/**
 * Registers a domain handler to execute when an event is cancelled.
 *
 * @param {Function} handler async ({ eventId, tx, cancellationReason, actorId }) => void
 */
export function registerCancellationSubscriber(handler) {
  if (typeof handler === 'function') {
    cancellationSubscribers.push(handler);
  }
}

/**
 * Pluggable domain hook invoked within the cancellation transaction.
 *
 * @param {object} params
 * @param {string} params.eventId
 * @param {import('@prisma/client').Prisma.TransactionClient} params.tx
 * @param {string} [params.cancellationReason]
 * @param {string} params.actorId
 */
export async function onEventCancelled({ eventId, tx, cancellationReason, actorId }) {
  logger.info({ eventId, actorId, cancellationReason }, 'Executing onEventCancelled domain hook');

  for (const subscriber of cancellationSubscribers) {
    try {
      await subscriber({ eventId, tx, cancellationReason, actorId });
    } catch (err) {
      logger.error(
        { eventId, error: err.message },
        'Cancellation hook subscriber encountered an error'
      );
      throw err;
    }
  }
}

/**
 * Formats a raw database event record into a client-safe response object.
 * Converts Decimal coordinates to strings and timestamps to ISO 8601 strings.
 *
 * @param {object} event
 * @returns {object|null}
 */
export function formatEventResponse(event) {
  if (!event) return null;

  const venue = event.venue || '';
  const city = event.city || '';
  const location = [venue, city].filter(Boolean).join(', ') || event.location || '';

  const ticketTypesList = Array.isArray(event.ticketTypes) ? event.ticketTypes : [];
  const totalSold = ticketTypesList.reduce(
    (sum, tt) => sum + Number(tt.soldQuantity ?? 0),
    0
  );
  const totalCapacity = ticketTypesList.reduce(
    (sum, tt) => sum + Number(tt.quantity ?? 0),
    0
  );
  const hasSales = ticketTypesList.some(
    (tt) => Number(tt.soldQuantity ?? 0) > 0
  );
  const grossRevenue = ticketTypesList
    .reduce((sum, tt) => sum + Number(tt.soldQuantity ?? 0) * Number(tt.price ?? 0), 0)
    .toFixed(2);

  return {
    id: event.id,
    organizerId: event.organizerId,
    title: event.title,
    description: event.description || null,
    bannerUrl: event.bannerUrl || null,
    category: event.category,
    venue: event.venue,
    city: event.city,
    location,
    policies: event.policies || null,
    latitude:
      event.latitude !== null && event.latitude !== undefined
        ? event.latitude.toString()
        : null,
    longitude:
      event.longitude !== null && event.longitude !== undefined
        ? event.longitude.toString()
        : null,
    startAt: event.startAt instanceof Date ? event.startAt.toISOString() : event.startAt,
    endAt: event.endAt instanceof Date ? event.endAt.toISOString() : event.endAt,
    status: event.status,
    moderationStatus: event.moderationStatus,
    moderationReason: event.moderationReason || null,
    createdAt: event.createdAt instanceof Date ? event.createdAt.toISOString() : event.createdAt,
    updatedAt: event.updatedAt instanceof Date ? event.updatedAt.toISOString() : event.updatedAt,
    organizer: event.organizer
      ? {
          id: event.organizer.id,
          name: event.organizer.name,
          username: event.organizer.username || null,
        }
      : undefined,
    hasSales,
    totalSold,
    totalCapacity,
    grossRevenue,
    ticketTypes: ticketTypesList.map((tt) => ({
      id: tt.id,
      name: tt.name,
      price:
        tt.price instanceof Prisma.Decimal
          ? tt.price.toFixed(2)
          : Number(tt.price).toFixed(2),
      quantity: Number(tt.quantity ?? 0),
      soldQuantity: Number(tt.soldQuantity ?? 0),
      available: Math.max(0, Number(tt.quantity ?? 0) - Number(tt.soldQuantity ?? 0)),
    })),
    ticketTypesSummary: ticketTypesList.map((tt) => ({
      id: tt.id,
      name: tt.name,
      price:
        tt.price instanceof Prisma.Decimal
          ? tt.price.toFixed(2)
          : Number(tt.price).toFixed(2),
      available: Math.max(0, Number(tt.quantity ?? 0) - Number(tt.soldQuantity ?? 0)),
    })),
  };
}

/**
 * Creates a new event in DRAFT status for an organizer.
 *
 * @param {object} params
 * @param {string} params.organizerId
 * @param {string} params.userEmail
 * @param {string} params.userRole
 * @param {object} params.data Event payload
 * @param {object} [params.auditContext]
 * @returns {Promise<object>} Created event
 */
export async function createEvent({ organizerId, userEmail, userRole, data, auditContext }) {
  if (userRole !== 'ORGANIZER' && userRole !== 'ADMIN') {
    throw new ForbiddenError('Only verified organizers can create events');
  }

  const event = await eventRepository.create({
    organizerId,
    title: data.title,
    description: data.description,
    bannerUrl: data.bannerUrl,
    category: data.category,
    venue: data.venue,
    city: data.city,
    policies: data.policies,
    latitude: data.latitude,
    longitude: data.longitude,
    startAt: data.startAt,
    endAt: data.endAt,
    status: EVENT_STATUS.DRAFT,
  });

  const eventLocation = [event.venue, event.city].filter(Boolean).join(', ') || 'Venue location';

  await auditService.log({
    userId: organizerId,
    action: AUDIT_ACTIONS.EVENT_CREATED,
    entityType: AUDIT_ENTITIES.EVENT,
    entityId: event.id,
    metadata: {
      title: event.title,
      category: event.category,
      startAt: event.startAt,
      endAt: event.endAt,
      venue: event.venue,
      city: event.city,
      location: eventLocation,
    },
    ip: auditContext?.ip,
  });

  let organizerName = 'Organizer';
  try {
    const user = await usersRepository.findById(organizerId);
    if (user?.name) {
      organizerName = user.name;
    }
  } catch (_) {
    // Non-blocking fallback
  }

  if (userEmail) {
    try {
      await notify.eventCreated({
        to: userEmail,
        userId: organizerId,
        eventId: event.id,
        organizerName,
        eventTitle: event.title,
        eventDate: event.startAt.toISOString(),
        eventLocation,
        manageUrl: `${env.FRONTEND_URL}/events/${event.id}/manage`,
      });
    } catch (err) {
      logger.warn({ eventId: event.id, error: err.message }, 'Failed to enqueue event creation email');
    }
  }

  return formatEventResponse(event);
}

/**
 * Retrieves details of a specific event. Enforces privacy rules so that draft,
 * cancelled, or removed events are visible only to the event owner or platform admins.
 *
 * @param {string} id Event UUID
 * @param {object} [callerUser] Authenticated user context
 * @returns {Promise<object>}
 */
export async function getEventDetails(id, callerUser = null) {
  const event = await eventRepository.findById(id);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isPubliclyVisible =
    (event.status === EVENT_STATUS.PUBLISHED ||
      event.status === EVENT_STATUS.CLOSED ||
      event.status === EVENT_STATUS.COMPLETED) &&
    event.moderationStatus !== MODERATION_STATUS.REMOVED;

  if (!isPubliclyVisible) {
    const isOwnerOrAdmin =
      callerUser &&
      (callerUser.id === event.organizerId || callerUser.role === 'ADMIN');

    if (!isOwnerOrAdmin) {
      throw new NotFoundError('Event not found');
    }
  }

  return formatEventResponse(event);
}

/**
 * Dispatches event queries between public discovery and organizer management.
 *
 * @param {object} queryParams
 * @param {object} [callerUser]
 * @returns {Promise<{ events: Array<object>, meta: object }>}
 */
export async function discoverEvents(queryParams = {}, callerUser = null) {
  const { page, limit, offset } = getPagination(queryParams, {
    defaultLimit: DISCOVERY_DEFAULTS.DEFAULT_LIMIT,
    maxLimit: DISCOVERY_DEFAULTS.MAX_LIMIT,
  });

  if (queryParams.mine === true) {
    if (!callerUser) {
      throw new UnauthorizedError('Authentication required to view your events');
    }
    if (callerUser.role !== 'ORGANIZER' && callerUser.role !== 'ADMIN') {
      throw new ForbiddenError('Only organizers can view their created events');
    }

    const { events, total } = await eventRepository.listOrganizerEvents({
      organizerId: callerUser.id,
      status: queryParams.status,
      limit,
      offset,
    });

    return {
      events: events.map(formatEventResponse),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  if (
    queryParams.status &&
    ![EVENT_STATUS.PUBLISHED, EVENT_STATUS.CLOSED, EVENT_STATUS.COMPLETED].includes(
      queryParams.status
    )
  ) {
    throw new ValidationError('Public discovery only supports active event status filters');
  }

  const { events, total } = await eventRepository.listPublic({
    search: queryParams.search,
    category: queryParams.category,
    city: queryParams.city,
    venue: queryParams.venue,
    location: queryParams.location,
    startDate: queryParams.startDate,
    endDate: queryParams.endDate,
    status: queryParams.status,
    limit,
    offset,
  });

  return {
    events: events.map(formatEventResponse),
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Updates event details.
 *
 * @param {string} id Event UUID
 * @param {object} callerUser Authenticated user
 * @param {object} data Fields to update
 * @param {object} [auditContext]
 * @returns {Promise<object>}
 */
export async function updateEvent(id, callerUser, data, auditContext) {
  const event = await eventRepository.findById(id);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin =
    callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to modify this event');
  }

  if (
    event.status === EVENT_STATUS.CANCELLED ||
    event.status === EVENT_STATUS.COMPLETED
  ) {
    throw new ConflictError(`Cannot modify an event that is ${event.status.toLowerCase()}`);
  }

  let dateModified = false;
  if (data.startAt || data.endAt) {
    const newStart = data.startAt ? new Date(data.startAt) : event.startAt;
    const newEnd = data.endAt ? new Date(data.endAt) : event.endAt;

    if (
      newStart.getTime() !== event.startAt.getTime() ||
      newEnd.getTime() !== event.endAt.getTime()
    ) {
      dateModified = true;
      if (event.status === EVENT_STATUS.PUBLISHED) {
        logger.warn(
          { eventId: id, previousStart: event.startAt, newStart, previousEnd: event.endAt, newEnd },
          'Published event date modification detected'
        );
      }
    }
  }

  const updated = await eventRepository.update(id, data);

  await auditService.log({
    userId: callerUser.id,
    action: AUDIT_ACTIONS.EVENT_UPDATED,
    entityType: AUDIT_ENTITIES.EVENT,
    entityId: id,
    metadata: {
      modifiedFields: Object.keys(data),
      dateModified,
      status: updated.status,
    },
    ip: auditContext?.ip,
  });

  return formatEventResponse(updated);
}

/**
 * Publishes an event, transitioning status from DRAFT to PUBLISHED atomically.
 *
 * @param {string} id Event UUID
 * @param {object} callerUser Authenticated user
 * @param {object} [auditContext]
 * @returns {Promise<object>}
 */
export async function publishEvent(id, callerUser, auditContext) {
  const event = await eventRepository.findById(id);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin =
    callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to publish this event');
  }

  if (new Date(event.startAt) <= new Date()) {
    throw new ConflictError('Cannot publish an event that starts in the past');
  }

  if (event.status !== EVENT_STATUS.DRAFT) {
    throw new ConflictError(`Cannot publish an event with status '${event.status}'`);
  }

  const ticketTypeCount = await ticketRepository.countByEventId(id);
  if (ticketTypeCount === 0) {
    throw new ConflictError('Cannot publish an event without at least one ticket type');
  }

  const result = await eventRepository.atomicUpdateStatus({
    id,
    expectedStatus: EVENT_STATUS.DRAFT,
    targetStatus: EVENT_STATUS.PUBLISHED,
  });

  if (result.count === 0) {
    throw new ConflictError('Concurrent state transition detected while publishing event');
  }

  await auditService.log({
    userId: callerUser.id,
    action: AUDIT_ACTIONS.EVENT_PUBLISHED,
    entityType: AUDIT_ENTITIES.EVENT,
    entityId: id,
    metadata: {
      previousStatus: EVENT_STATUS.DRAFT,
      targetStatus: EVENT_STATUS.PUBLISHED,
    },
    ip: auditContext?.ip,
  });

  const refreshed = await eventRepository.findById(id);
  return formatEventResponse(refreshed);
}

/**
 * Cancels an event, executing cascade hooks and audit logging within a transaction.
 *
 * @param {string} id Event UUID
 * @param {object} callerUser Authenticated user
 * @param {string} [cancellationReason]
 * @param {object} [auditContext]
 * @returns {Promise<object>}
 */
export async function cancelEvent(id, callerUser, cancellationReason, auditContext) {
  const event = await eventRepository.findById(id);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin =
    callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to cancel this event');
  }

  if (event.status === EVENT_STATUS.CANCELLED) {
    throw new ConflictError('Event is already cancelled');
  }

  if (event.status === EVENT_STATUS.COMPLETED) {
    throw new ConflictError('Cannot cancel a completed event');
  }

  const cancelled = await withTransaction(async (tx) => {
    const updated = await eventRepository.update(
      id,
      { status: EVENT_STATUS.CANCELLED },
      tx
    );

    await onEventCancelled({
      eventId: id,
      tx,
      cancellationReason,
      actorId: callerUser.id,
    });

    await auditService.log(
      {
        userId: callerUser.id,
        action: AUDIT_ACTIONS.EVENT_CANCELLED,
        entityType: AUDIT_ENTITIES.EVENT,
        entityId: id,
        metadata: {
          previousStatus: event.status,
          cancellationReason: cancellationReason || null,
        },
        ip: auditContext?.ip,
      },
      tx
    );

    return updated;
  });

  return formatEventResponse(cancelled);
}

/**
 * Deletes an event record. Only DRAFT events can be deleted; active/published
 * events must be cancelled instead to preserve financial records.
 *
 * @param {string} id Event UUID
 * @param {object} callerUser Authenticated user
 * @param {object} [auditContext]
 * @returns {Promise<{ id: string, deleted: boolean }>}
 */
export async function deleteEvent(id, callerUser, auditContext) {
  const event = await eventRepository.findById(id);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin =
    callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to delete this event');
  }

  if (event.status !== EVENT_STATUS.DRAFT) {
    throw new ConflictError(
      'Only draft events can be deleted. Published or active events must be cancelled.'
    );
  }

  await eventRepository.deleteById(id);

  await auditService.log({
    userId: callerUser.id,
    action: AUDIT_ACTIONS.EVENT_DELETED,
    entityType: AUDIT_ENTITIES.EVENT,
    entityId: id,
    metadata: {
      title: event.title,
      category: event.category,
      organizerId: event.organizerId,
    },
    ip: auditContext?.ip,
  });

  return { id, deleted: true };
}

/**
 * Performs an administrative moderation action on an event.
 *
 * @param {string} id Event UUID
 * @param {object} adminUser Administrator user context
 * @param {object} params
 * @param {string} params.action APPROVE, REMOVE, or FLAG
 * @param {string} [params.reason]
 * @param {object} [auditContext]
 * @returns {Promise<object>}
 */
export async function moderateEvent(id, adminUser, { action, reason }, auditContext) {
  if (adminUser.role !== 'ADMIN') {
    throw new ForbiddenError('Only administrators can moderate events');
  }

  const event = await eventRepository.findById(id);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  let targetModerationStatus;
  if (action === MODERATION_ACTIONS.APPROVE) {
    targetModerationStatus = MODERATION_STATUS.APPROVED;
  } else if (action === MODERATION_ACTIONS.REMOVE) {
    targetModerationStatus = MODERATION_STATUS.REMOVED;
  } else if (action === MODERATION_ACTIONS.FLAG) {
    targetModerationStatus = MODERATION_STATUS.FLAGGED;
  } else {
    throw new ValidationError(`Unknown moderation action: ${action}`);
  }

  const updated = await eventRepository.update(id, {
    moderationStatus: targetModerationStatus,
    moderationReason: reason || null,
  });

  await auditService.log({
    userId: adminUser.id,
    action: AUDIT_ACTIONS.EVENT_MODERATED,
    entityType: AUDIT_ENTITIES.EVENT,
    entityId: id,
    metadata: {
      action,
      reason: reason || null,
      previousModerationStatus: event.moderationStatus,
      newModerationStatus: targetModerationStatus,
    },
    ip: auditContext?.ip,
  });

  return formatEventResponse(updated);
}

/**
 * Lists events requiring administrative moderation.
 *
 * @param {object} queryParams
 * @returns {Promise<{ events: Array<object>, meta: object }>}
 */
export async function listModerationEvents(queryParams = {}) {
  const { page, limit, offset } = getPagination(queryParams, {
    defaultLimit: DISCOVERY_DEFAULTS.DEFAULT_LIMIT,
    maxLimit: DISCOVERY_DEFAULTS.MAX_LIMIT,
  });

  const { events, total } = await eventRepository.listForModeration({
    status: queryParams.status,
    limit,
    offset,
  });

  return {
    events: events.map(formatEventResponse),
    meta: buildPaginationMeta(total, page, limit),
  };
}

export default {
  registerCancellationSubscriber,
  onEventCancelled,
  formatEventResponse,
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
