import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { withTransaction } from '../../database/client.js';
import { logger } from '../../utils/logger.js';
import {
  AppError,
  NotFoundError,
  ConflictError,
  ForbiddenError,
  ValidationError,
} from '../../utils/errors.js';
import { EVENT_STATUS, MODERATION_STATUS } from '../events/constants.js';
import * as eventRepository from '../events/repository.js';
import * as orderRepository from '../orders/repository.js';
import * as notificationService from '../notifications/service.js';
import { NOTIFICATION_TEMPLATES, NOTIFICATION_TYPES } from '../notifications/constants.js';
import { registerCancellationSubscriber } from '../events/service.js';
import * as ticketRepository from './repository.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import { TICKET_STATUS, TICKET_ERROR_CODES, QR_CONFIG } from './constants.js';
import { supabaseAdmin } from '../../config/supabase.js';
import { env } from '../../config/env.js';
import { buildPaginationMeta } from '../../utils/pagination.js';
import {
  generateTicketCode,
  signQrToken,
  verifyQrToken,
  renderQrDataUrl,
  renderQrBuffer,
} from './qr.js';

/** Maximum number of tickets allowed on a single order (mirrors createOrderSchema). */
const PER_ORDER_TICKET_CAP = 10;

/**
 * Formats a raw database ticket type record into a client-safe response object.
 * Serializes Decimal price to two-decimal string, calculates availability, and
 * computes the maximum quantity the current caller may add to a single order.
 *
 * @param {object} ticketType
 * @param {object} [options]
 * @param {number} [options.userPurchasedAndHeld] Quantity already paid/held by an authenticated caller
 * @param {number} [options.maxPurchasable] Explicit override for computed value
 * @returns {object|null}
 */
export function formatTicketTypeResponse(ticketType, options = {}) {
  if (!ticketType) return null;

  const priceStr =
    ticketType.price instanceof Prisma.Decimal
      ? ticketType.price.toFixed(2)
      : Number(ticketType.price).toFixed(2);

  const quantity = Number(ticketType.quantity);
  const soldQuantity = Number(ticketType.soldQuantity ?? 0);
  const available = Math.max(0, quantity - soldQuantity);

  const purchaseLimitValue = ticketType.purchaseLimit;
  const purchaseLimit =
    purchaseLimitValue === null || purchaseLimitValue === undefined
      ? null
      : Number(purchaseLimitValue);

  let remainingLimit = PER_ORDER_TICKET_CAP;
  if (purchaseLimit > 0) {
    remainingLimit = Math.max(0, purchaseLimit - (options.userPurchasedAndHeld ?? 0));
  }

  const maxPurchasable =
    typeof options.maxPurchasable === 'number'
      ? options.maxPurchasable
      : Math.max(0, Math.min(available, PER_ORDER_TICKET_CAP, remainingLimit));

  return {
    id: ticketType.id,
    eventId: ticketType.eventId,
    name: ticketType.name,
    description: ticketType.description || null,
    price: priceStr,
    quantity,
    soldQuantity,
    available,
    maxPurchasable,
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

  let userCountsMap = new Map();
  if (callerUser?.id && ticketTypes.length > 0) {
    const ticketTypeIds = ticketTypes.map((ticketType) => ticketType.id);
    userCountsMap = await orderRepository.getUserPurchasedAndHeldQuantitiesByEvent(
      callerUser.id,
      ticketTypeIds
    );
  }

  return ticketTypes.map((ticketType) =>
    callerUser?.id
      ? formatTicketTypeResponse(ticketType, {
          userPurchasedAndHeld: userCountsMap.get(ticketType.id) || 0,
        })
      : formatTicketTypeResponse(ticketType)
  );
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

/**
 * Formats a raw database ticket record into an attendee-safe projection.
 *
 * @param {object} ticket
 * @returns {object|null}
 */
export function formatTicketResponse(ticket) {
  if (!ticket) return null;

  return {
    id: ticket.id,
    orderId: ticket.orderId,
    eventId: ticket.eventId,
    ticketCode: ticket.ticketCode,
    status: ticket.status,
    checkedInAt:
      ticket.checkedInAt instanceof Date
        ? ticket.checkedInAt.toISOString()
        : ticket.checkedInAt || null,
    createdAt:
      ticket.createdAt instanceof Date
        ? ticket.createdAt.toISOString()
        : ticket.createdAt,
    event: ticket.event
      ? {
          id: ticket.event.id,
          title: ticket.event.title,
          venue: ticket.event.venue,
          city: ticket.event.city,
          location: [ticket.event.venue, ticket.event.city].filter(Boolean).join(', ') || ticket.event.location || '',
          policies: ticket.event.policies || null,
          startAt:
            ticket.event.startAt instanceof Date
              ? ticket.event.startAt.toISOString()
              : ticket.event.startAt,
          endAt:
            ticket.event.endAt instanceof Date
              ? ticket.event.endAt.toISOString()
              : ticket.event.endAt,
          bannerUrl: ticket.event.bannerUrl || null,
          status: ticket.event.status,
        }
      : undefined,
    ticketType: ticket.order?.ticketType
      ? {
          id: ticket.order.ticketType.id,
          name: ticket.order.ticketType.name,
          price:
            ticket.order.ticketType.price instanceof Prisma.Decimal
              ? ticket.order.ticketType.price.toFixed(2)
              : Number(ticket.order.ticketType.price).toFixed(2),
        }
      : undefined,
    attendee: ticket.order?.user
      ? {
          id: ticket.order.user.id,
          name: ticket.order.user.name,
          username: ticket.order.user.username,
        }
      : undefined,
  };
}

/**
 * Generates and persists ticket passes for a completed order.
 * Operates inside the caller's active database transaction.
 * Idempotent per order: returns existing tickets if already issued.
 *
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {object} order Target order record
 * @returns {Promise<Array<object>>} Array of issued ticket entities
 */
export async function issueTickets(tx, order) {
  if (!order || !order.id) {
    throw new AppError(400, 'INVALID_ORDER', 'Valid order is required to issue tickets');
  }

  // 1. Idempotency check: if tickets already exist for this order, return them
  const existingTickets = await ticketRepository.findTicketsByOrderId(order.id, tx);
  if (existingTickets.length > 0) {
    logger.info(
      { orderId: order.id, existingCount: existingTickets.length },
      'Tickets already exist for order; returning existing tickets'
    );
    return existingTickets;
  }

  // 2. Resolve eventId from ticketType if not directly populated on order
  let eventId = order.eventId;
  if (!eventId) {
    if (order.ticketType?.eventId) {
      eventId = order.ticketType.eventId;
    } else if (order.ticketTypeId) {
      const tier = await tx.ticketType.findUnique({
        where: { id: order.ticketTypeId },
        select: { eventId: true },
      });
      eventId = tier?.eventId;
    }
  }

  if (!eventId) {
    throw new NotFoundError('Associated event could not be determined for ticket issuance');
  }

  // 3. Construct individual tickets with unique human codes and signed QR tokens
  const quantity = Number(order.quantity);
  const now = await ticketRepository.getDatabaseTime(tx);
  const ticketsToCreate = [];

  for (let i = 0; i < quantity; i++) {
    const ticketId = crypto.randomUUID();
    const ticketCode = generateTicketCode();
    const qrToken = signQrToken({
      ticketId,
      eventId,
      issuedAt: now.getTime(),
    });

    ticketsToCreate.push({
      id: ticketId,
      orderId: order.id,
      eventId,
      ticketCode,
      qrToken,
      status: TICKET_STATUS.VALID,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Batch persist tickets
  await ticketRepository.createManyTickets(ticketsToCreate, tx);

  // 5. Query full ticket entities with relations for callers
  const createdTickets = await ticketRepository.findTicketsByOrderId(order.id, tx);

  logger.info(
    { orderId: order.id, count: createdTickets.length, eventId },
    'Successfully issued tickets for order'
  );

  return createdTickets;
}

/**
 * Retrieves a paginated list of tickets owned by the authenticated user.
 *
 * @param {object} params
 * @param {string} params.userId Authenticated user UUID
 * @param {object} [params.query={}] Query filters (status, eventId, page, limit)
 * @returns {Promise<{ tickets: Array<object>, meta: object }>}
 */
export async function listUserTickets({ userId, query = {} }) {
  const { status, eventId } = query;
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const offset = (page - 1) * limit;

  const { total, tickets } = await ticketRepository.listUserTickets({
    userId,
    status,
    eventId,
    limit,
    offset,
  });

  return {
    tickets: tickets.map(formatTicketResponse),
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Retrieves details for a specific ticket, enforcing ownership or administrative privileges.
 *
 * @param {object} params
 * @param {string} params.userId Authenticated user UUID
 * @param {string} params.userRole Authenticated user role
 * @param {string} params.ticketId Ticket UUID
 * @returns {Promise<object>} Formatted ticket object
 */
export async function getTicketById({ userId, userRole, ticketId }) {
  if (!ticketId) {
    throw new AppError(400, 'MISSING_TICKET_ID', 'Ticket ID is required');
  }

  const ticket = await ticketRepository.findTicketById(ticketId);
  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  const isOwner = ticket.order?.userId === userId;
  const isOrganizer = ticket.event?.organizerId === userId;
  const isAdmin = userRole === 'ADMIN';

  if (!isOwner && !isOrganizer && !isAdmin) {
    throw new NotFoundError('Ticket not found');
  }

  return formatTicketResponse(ticket);
}

/**
 * Generates and returns a rendered QR code for an attendee ticket.
 *
 * @param {object} params
 * @param {string} params.userId Authenticated user UUID
 * @param {string} params.userRole Authenticated user role
 * @param {string} params.ticketId Ticket UUID
 * @param {boolean} [params.allowUsed=true] Whether to allow viewing already checked-in passes
 * @param {string} [params.format='json'] Output format ('json' or 'png')
 * @returns {Promise<object>} QR rendering data object
 */
export async function getTicketQr({
  userId,
  userRole,
  ticketId,
  allowUsed = true,
  format = 'json',
}) {
  if (!ticketId) {
    throw new AppError(400, 'MISSING_TICKET_ID', 'Ticket ID is required');
  }

  const ticket = await ticketRepository.findTicketById(ticketId);
  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  const isOwner = ticket.order?.userId === userId;
  const isAdmin = userRole === 'ADMIN';

  if (!isOwner && !isAdmin) {
    throw new ForbiddenError('You are not authorized to access this ticket QR code');
  }

  if (ticket.status === TICKET_STATUS.CANCELLED) {
    throw new ConflictError(
      'Cannot display QR code for a cancelled ticket',
      TICKET_ERROR_CODES.TICKET_CANCELLED
    );
  }

  if (ticket.status === TICKET_STATUS.USED && !allowUsed) {
    const checkedInTime = ticket.checkedInAt
      ? ticket.checkedInAt.toISOString()
      : 'an earlier time';
    throw new ConflictError(
      `Ticket was already checked in at ${checkedInTime}`,
      TICKET_ERROR_CODES.ALREADY_USED,
      [{ checkedInAt: ticket.checkedInAt }]
    );
  }

  if (format === 'png') {
    const qrBuffer = await renderQrBuffer(ticket.qrToken);
    return {
      format: 'png',
      buffer: qrBuffer,
      contentType: 'image/png',
      ticket: formatTicketResponse(ticket),
    };
  }

  const qrDataUrl = await renderQrDataUrl(ticket.qrToken);

  return {
    format: 'json',
    qrDataUrl,
    qrToken: ticket.qrToken,
    ticketCode: ticket.ticketCode,
    status: ticket.status,
    checkedInAt: ticket.checkedInAt ? ticket.checkedInAt.toISOString() : null,
    ticket: formatTicketResponse(ticket),
  };
}

/**
 * Validates and checks in an attendee ticket at the venue entrance.
 * Validates cryptographic QR token or manual ticketCode fallback and atomically marks ticket as USED.
 *
 * @param {object} params
 * @param {object} params.scannerUser Authenticated scanning staff
 * @param {string} [params.qrToken] Cryptographic signed QR string
 * @param {string} [params.ticketCode] Human-readable ticket code fallback
 * @param {string} params.eventId Target event UUID
 * @param {object} [params.auditContext] IP and telemetry data
 * @returns {Promise<object>} Check-in confirmation data
 */
export async function checkInTicket({ scannerUser, qrToken, ticketCode, eventId, auditContext }) {
  if (!qrToken && !ticketCode) {
    throw new AppError(400, TICKET_ERROR_CODES.INVALID_QR, 'Either qrToken or ticketCode is required');
  }
  if (!eventId) {
    throw new AppError(400, 'MISSING_EVENT_ID', 'Event ID is required');
  }

  // Step 1: If QR token is present, perform cryptographic verification of token signature in constant time
  if (qrToken) {
    const verification = verifyQrToken(qrToken);
    if (!verification.valid) {
      logger.warn({ qrToken, error: verification.error }, 'Ticket QR signature verification failed');
      throw new AppError(
        400,
        TICKET_ERROR_CODES.INVALID_QR,
        'Invalid or tampered ticket QR code'
      );
    }

    const tokenPayload = verification.payload;

    // Step 2: Validate event match from token payload before acquiring database locks
    if (tokenPayload.eid !== eventId) {
      throw new AppError(
        400,
        TICKET_ERROR_CODES.WRONG_EVENT,
        'Ticket belongs to a different event'
      );
    }
  }

  // Step 3: Atomic check-in inside database transaction
  return withTransaction(async (tx) => {
    // 3a. Authorize scanner: event ownership or ADMIN
    const event = await eventRepository.findById(eventId, tx);
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    const isOrganizerOwner = event.organizerId === scannerUser.id;
    const isAdmin = scannerUser.role === 'ADMIN';

    if (!isOrganizerOwner && !isAdmin) {
      throw new ForbiddenError(
        'You do not have permission to check in tickets for this event',
        TICKET_ERROR_CODES.UNAUTHORIZED_CHECK_IN
      );
    }

    // 3b. Retrieve ticket by token or code
    const ticket = qrToken
      ? await ticketRepository.findTicketByQrToken(qrToken, tx)
      : await ticketRepository.findTicketByCode(ticketCode.trim().toUpperCase(), tx);

    if (!ticket) {
      throw new NotFoundError('Ticket not found', TICKET_ERROR_CODES.TICKET_NOT_FOUND);
    }

    // 3c. Double check event match in DB
    if (ticket.eventId !== eventId) {
      throw new AppError(
        400,
        TICKET_ERROR_CODES.WRONG_EVENT,
        'Ticket belongs to a different event'
      );
    }

    // 3d. Check current lifecycle status
    if (ticket.status === TICKET_STATUS.CANCELLED) {
      throw new ConflictError(
        'Ticket has been cancelled and cannot be used for entry',
        TICKET_ERROR_CODES.TICKET_CANCELLED
      );
    }

    if (ticket.status === TICKET_STATUS.USED) {
      const checkedInTime = ticket.checkedInAt
        ? ticket.checkedInAt.toISOString()
        : 'an earlier time';
      throw new ConflictError(
        `Ticket was already checked in at ${checkedInTime}`,
        TICKET_ERROR_CODES.ALREADY_USED,
        [{ checkedInAt: ticket.checkedInAt }]
      );
    }

    // 3e. Atomic update to eliminate double-scan race conditions
    const dbNow = await ticketRepository.getDatabaseTime(tx);
    const updatedCount = await ticketRepository.atomicCheckIn(ticket.id, eventId, dbNow, tx);

    if (updatedCount === 0) {
      // Parallel race detected; reload ticket to provide exact check-in time
      const freshTicket = await ticketRepository.findTicketById(ticket.id, tx);
      const checkedInTime = freshTicket?.checkedInAt
        ? freshTicket.checkedInAt.toISOString()
        : 'an earlier time';
      throw new ConflictError(
        `Ticket was already checked in at ${checkedInTime}`,
        TICKET_ERROR_CODES.ALREADY_USED,
        [{ checkedInAt: freshTicket?.checkedInAt }]
      );
    }

    // 3g. Record audit telemetry for gate check-in
    await auditService.log(
      {
        userId: scannerUser.id,
        action: AUDIT_ACTIONS.TICKET_CHECKED_IN,
        entityType: AUDIT_ENTITIES.TICKET,
        entityId: ticket.id,
        metadata: {
          eventId,
          ticketCode: ticket.ticketCode,
          orderId: ticket.orderId,
        },
        ip: auditContext?.ip || null,
      },
      tx
    );

    // 3h. Return confirmation payload for gate staff
    return {
      ticketId: ticket.id,
      ticketCode: ticket.ticketCode,
      status: TICKET_STATUS.USED,
      checkedInAt: dbNow.toISOString(),
      attendeeName: ticket.order?.user?.name || 'Attendee',
      ticketTypeName: ticket.order?.ticketType?.name || 'General Admission',
      eventTitle: event.title,
    };
  });
}

/**
 * Cancels all tickets belonging to an event.
 *
 * @param {object} params
 * @param {string} params.eventId Event UUID
 * @param {import('@prisma/client').Prisma.TransactionClient} params.tx
 * @returns {Promise<Prisma.BatchPayload>}
 */
export async function cancelEventTickets({ eventId, tx }) {
  const result = await ticketRepository.cancelTicketsByEventId(eventId, tx);
  logger.info({ eventId, cancelledCount: result.count }, 'Event tickets marked as CANCELLED');
  return result;
}

/**
 * Asynchronously enqueues a consolidated ticket delivery email for an order.
 * Generates PNG QR attachments with inline CID mapping for all passes in the order.
 *
 * @param {object} params
 * @param {string} params.orderId UUID of the order
 * @param {string} [params.userEmail] Recipient email address
 * @param {string} [params.userName] Attendee display name
 * @param {Array<object>} [params.tickets] Pre-fetched ticket records
 * @returns {Promise<object|null>} Enqueue result
 */
export async function dispatchOrderTicketEmail({ orderId, userEmail, userName, tickets }) {
  try {
    const order = await orderRepository.findById(orderId);
    if (!order) {
      logger.warn({ orderId }, 'Cannot send ticket email: order not found');
      return null;
    }

    const orderTickets =
      tickets && tickets.length > 0
        ? tickets
        : await ticketRepository.findTicketsByOrderId(orderId);

    if (!orderTickets || orderTickets.length === 0) {
      logger.warn({ orderId }, 'Cannot send ticket email: no tickets found for order');
      return null;
    }

    // Resolve recipient email address
    let recipientEmail = userEmail;
    if (!recipientEmail) {
      try {
        const { data, error } = await supabaseAdmin.auth.admin.getUserById(order.userId);
        if (!error && data?.user?.email) {
          recipientEmail = data.user.email;
        }
      } catch (err) {
        logger.warn(
          { userId: order.userId, error: err.message },
          'Failed to resolve user email from Supabase Admin'
        );
      }
    }

    if (!recipientEmail) {
      logger.warn(
        { orderId, userId: order.userId },
        'Recipient email unavailable; skipping ticket email'
      );
      return null;
    }

    const event = order.ticketType?.event;
    const ticketType = order.ticketType;
    const attendeeName = userName || order.user?.name || 'Attendee';

    // Generate inline attachments for each ticket
    const attachments = [];
    for (let i = 0; i < orderTickets.length; i++) {
      const t = orderTickets[i];
      const qrBuffer = await renderQrBuffer(t.qrToken);
      attachments.push({
        filename: `ticket-${t.ticketCode}.png`,
        content: qrBuffer.toString('base64'),
        cid: i === 0 ? 'ticket-qr' : `ticket-qr-${i}`,
      });
    }

    const primaryTicket = orderTickets[0];
    const ticketCodes = orderTickets.map((t) => t.ticketCode).join(', ');

    const emailData = {
      eventTitle: event?.title || 'Rally Event',
      ticketNumber:
        orderTickets.length > 1
          ? `${primaryTicket.ticketCode} (+${orderTickets.length - 1} more)`
          : primaryTicket.ticketCode,
      ticketCodes,
      attendeeName,
      ticketType: ticketType?.name || 'General Admission',
      qrCodeUrl: 'cid:ticket-qr',
      eventDate: event?.startAt
        ? new Date(event.startAt).toLocaleString('en-US', {
            dateStyle: 'full',
            timeStyle: 'short',
          })
        : 'See event details',
      eventLocation:
        [event?.venue, event?.city].filter(Boolean).join(', ') ||
        event?.location ||
        'Venue location',
      viewTicketUrl: `${env.FRONTEND_URL}/orders/${order.id}`,
    };

    return await notificationService.enqueueNotification({
      to: recipientEmail,
      template: NOTIFICATION_TEMPLATES.TICKET_EMAIL,
      data: emailData,
      userId: order.userId,
      entityId: order.id,
      type: NOTIFICATION_TYPES.TICKET_DELIVERY,
      attachments,
    });
  } catch (error) {
    logger.error(
      { orderId, error: error.message },
      'Error during ticket delivery email preparation'
    );
    return null;
  }
}

// Automatically register subscriber for event cancellation hook
registerCancellationSubscriber(async ({ eventId, tx }) => {
  await cancelEventTickets({ eventId, tx });
});

export default {
  formatTicketTypeResponse,
  createTicketType,
  listTicketTypes,
  updateTicketType,
  deleteTicketType,
  formatTicketResponse,
  issueTickets,
  listUserTickets,
  getTicketById,
  getTicketQr,
  checkInTicket,
  cancelEventTickets,
  dispatchOrderTicketEmail,
};

