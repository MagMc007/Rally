import { Prisma } from '@prisma/client';
import { withTransaction } from '../../database/client.js';
import {
  NotFoundError,
  ConflictError,
  ForbiddenError,
  ValidationError,
} from '../../utils/errors.js';
import { EVENT_STATUS, MODERATION_STATUS } from '../events/constants.js';
import * as eventRepository from '../events/repository.js';
import * as ticketRepository from './repository.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';

/**
 * Formats a raw database ticket type record into a client-safe response object.
 * Serializes Decimal price to two-decimal string and calculates availability.
 *
 * @param {object} ticketType
 * @returns {object|null}
 */
export function formatTicketTypeResponse(ticketType) {
  if (!ticketType) return null;

  const priceStr =
    ticketType.price instanceof Prisma.Decimal
      ? ticketType.price.toFixed(2)
      : Number(ticketType.price).toFixed(2);

  const quantity = Number(ticketType.quantity);
  const soldQuantity = Number(ticketType.soldQuantity ?? 0);
  const available = Math.max(0, quantity - soldQuantity);

  return {
    id: ticketType.id,
    eventId: ticketType.eventId,
    name: ticketType.name,
    description: ticketType.description || null,
    price: priceStr,
    quantity,
    soldQuantity,
    available,
    purchaseLimit: ticketType.purchaseLimit ?? null,
    createdAt:
      ticketType.createdAt instanceof Date
        ? ticketType.createdAt.toISOString()
        : ticketType.createdAt,
    updatedAt:
      ticketType.updatedAt instanceof Date
        ? ticketType.updatedAt.toISOString()
        : ticketType.updatedAt,
  };
}

/**
 * Creates a new ticket tier for an event.
 *
 * @param {object} params
 * @param {string} params.eventId
 * @param {object} params.callerUser Authenticated user
 * @param {object} params.data Ticket tier attributes
 * @param {object} [params.auditContext]
 * @returns {Promise<object>} Created ticket tier
 */
export async function createTicketType({ eventId, callerUser, data, auditContext }) {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin =
    callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to add ticket types to this event');
  }

  if (
    event.status === EVENT_STATUS.CANCELLED ||
    event.status === EVENT_STATUS.COMPLETED
  ) {
    throw new ConflictError(
      `Cannot add ticket types to an event that is ${event.status.toLowerCase()}`
    );
  }

  const ticketType = await ticketRepository.create({
    eventId,
    name: data.name,
    description: data.description,
    price: data.price,
    quantity: data.quantity,
    purchaseLimit: data.purchaseLimit,
  });

  await auditService.log({
    userId: callerUser.id,
    action: AUDIT_ACTIONS.TICKET_TYPE_CREATED,
    entityType: AUDIT_ENTITIES.TICKET_TYPE,
    entityId: ticketType.id,
    metadata: {
      eventId,
      name: ticketType.name,
      price: ticketType.price.toString(),
      quantity: ticketType.quantity,
      purchaseLimit: ticketType.purchaseLimit,
    },
    ip: auditContext?.ip,
  });

  return formatTicketTypeResponse(ticketType);
}

/**
 * Lists ticket tiers for an event with availability information.
 *
 * @param {object} params
 * @param {string} params.eventId
 * @param {object} [params.callerUser] Optional authenticated user
 * @returns {Promise<Array<object>>}
 */
export async function listTicketTypes({ eventId, callerUser }) {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin =
    callerUser &&
    (callerUser.id === event.organizerId || callerUser.role === 'ADMIN');

  if (
    (event.status === EVENT_STATUS.DRAFT ||
      event.moderationStatus === MODERATION_STATUS.REMOVED) &&
    !isOwnerOrAdmin
  ) {
    throw new NotFoundError('Event not found');
  }

  const ticketTypes = await ticketRepository.findManyByEventId(eventId);
  return ticketTypes.map(formatTicketTypeResponse);
}

/**
 * Updates a ticket tier's attributes.
 *
 * @param {object} params
 * @param {string} params.id Ticket type UUID
 * @param {object} params.callerUser Authenticated user
 * @param {object} params.data Fields to update
 * @param {object} [params.auditContext]
 * @returns {Promise<object>} Updated ticket tier
 */
export async function updateTicketType({ id, callerUser, data, auditContext }) {
  const existing = await ticketRepository.findById(id);
  if (!existing) {
    throw new NotFoundError('Ticket type not found');
  }

  const isOwnerOrAdmin =
    callerUser.id === existing.event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to modify this ticket type');
  }

  if (
    existing.event.status === EVENT_STATUS.CANCELLED ||
    existing.event.status === EVENT_STATUS.COMPLETED
  ) {
    throw new ConflictError(
      `Cannot modify ticket types for an event that is ${existing.event.status.toLowerCase()}`
    );
  }

  if (data.quantity !== undefined) {
    const updated = await withTransaction(async (tx) => {
      const locked = await ticketRepository.findByIdWithLock(id, tx);
      if (!locked) {
        throw new NotFoundError('Ticket type not found');
      }

      if (data.quantity < locked.soldQuantity) {
        throw new ValidationError('Cannot reduce quantity below already sold quantity');
      }

      const saved = await ticketRepository.update(id, data, tx);

      await auditService.log(
        {
          userId: callerUser.id,
          action: AUDIT_ACTIONS.TICKET_TYPE_UPDATED,
          entityType: AUDIT_ENTITIES.TICKET_TYPE,
          entityId: id,
          metadata: {
            before: {
              name: locked.name,
              price: locked.price.toString(),
              quantity: locked.quantity,
              purchaseLimit: locked.purchaseLimit,
            },
            after: {
              ...data,
              price: data.price !== undefined ? data.price.toString() : locked.price.toString(),
            },
          },
          ip: auditContext?.ip,
        },
        tx
      );

      return saved;
    });

    return formatTicketTypeResponse(updated);
  }

  const updated = await ticketRepository.update(id, data);

  await auditService.log({
    userId: callerUser.id,
    action: AUDIT_ACTIONS.TICKET_TYPE_UPDATED,
    entityType: AUDIT_ENTITIES.TICKET_TYPE,
    entityId: id,
    metadata: {
      before: {
        name: existing.name,
        price: existing.price.toString(),
        quantity: existing.quantity,
        purchaseLimit: existing.purchaseLimit,
      },
      after: {
        ...data,
        price: data.price !== undefined ? data.price.toString() : existing.price.toString(),
      },
    },
    ip: auditContext?.ip,
  });

  return formatTicketTypeResponse(updated);
}

/**
 * Removes an unsold ticket tier.
 *
 * @param {object} params
 * @param {string} params.id Ticket type UUID
 * @param {object} params.callerUser Authenticated user
 * @param {object} [params.auditContext]
 * @returns {Promise<void>}
 */
export async function deleteTicketType({ id, callerUser, auditContext }) {
  const existing = await ticketRepository.findById(id);
  if (!existing) {
    throw new NotFoundError('Ticket type not found');
  }

  const isOwnerOrAdmin =
    callerUser.id === existing.event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to delete this ticket type');
  }

  if (
    existing.event.status === EVENT_STATUS.CANCELLED ||
    existing.event.status === EVENT_STATUS.COMPLETED
  ) {
    throw new ConflictError(
      `Cannot delete ticket types for an event that is ${existing.event.status.toLowerCase()}`
    );
  }

  if (existing.soldQuantity > 0) {
    throw new ConflictError('Cannot delete a ticket type that has existing sales or holds');
  }

  await ticketRepository.deleteById(id);

  await auditService.log({
    userId: callerUser.id,
    action: AUDIT_ACTIONS.TICKET_TYPE_DELETED,
    entityType: AUDIT_ENTITIES.TICKET_TYPE,
    entityId: id,
    metadata: {
      eventId: existing.eventId,
      name: existing.name,
      soldQuantity: existing.soldQuantity,
    },
    ip: auditContext?.ip,
  });
}
