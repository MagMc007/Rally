import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { withTransaction } from '../../database/client.js';
import {
  NotFoundError,
  ConflictError,
  ForbiddenError,
  ValidationError,
} from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';
import * as eventRepository from '../events/repository.js';
import { EVENT_STATUS, MODERATION_STATUS } from '../events/constants.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import * as inventory from './inventory.js';
import * as orderRepository from './repository.js';
import * as ticketService from '../tickets/service.js';

/**
 * Formats a raw database order record into a clean, client-safe response object.
 * Serializes Decimal fields and computes remaining hold time in seconds.
 *
 * @param {object|null} order
 * @returns {object|null}
 */
export function formatOrderResponse(order) {
  if (!order) return null;

  const totalAmountStr =
    order.totalAmount instanceof Prisma.Decimal
      ? order.totalAmount.toFixed(2)
      : Number(order.totalAmount || 0).toFixed(2);

  let remainingHoldSeconds = 0;
  if (order.status === 'PENDING' && order.expiresAt) {
    const diffMs = new Date(order.expiresAt).getTime() - Date.now();
    remainingHoldSeconds = Math.max(0, Math.floor(diffMs / 1000));
  }

  let formattedTicketType = null;
  if (order.ticketType) {
    const unitPriceStr =
      order.ticketType.price instanceof Prisma.Decimal
        ? order.ticketType.price.toFixed(2)
        : Number(order.ticketType.price || 0).toFixed(2);

    formattedTicketType = {
      id: order.ticketType.id,
      name: order.ticketType.name,
      price: unitPriceStr,
      eventId: order.ticketType.eventId,
      event: order.ticketType.event
        ? {
            id: order.ticketType.event.id,
            title: order.ticketType.event.title,
            venue: order.ticketType.event.venue,
            city: order.ticketType.event.city,
            location: [order.ticketType.event.venue, order.ticketType.event.city].filter(Boolean).join(', ') || order.ticketType.event.location || '',
            policies: order.ticketType.event.policies || null,
            startAt:
              order.ticketType.event.startAt instanceof Date
                ? order.ticketType.event.startAt.toISOString()
                : order.ticketType.event.startAt,
            endAt:
              order.ticketType.event.endAt instanceof Date
                ? order.ticketType.event.endAt.toISOString()
                : order.ticketType.event.endAt,
          }
        : undefined,
    };
  }

  return {
    id: order.id,
    userId: order.userId,
    ticketTypeId: order.ticketTypeId,
    quantity: order.quantity,
    totalAmount: totalAmountStr,
    status: order.status,
    expiresAt:
      order.expiresAt instanceof Date
        ? order.expiresAt.toISOString()
        : order.expiresAt,
    remainingHoldSeconds,
    createdAt:
      order.createdAt instanceof Date
        ? order.createdAt.toISOString()
        : order.createdAt,
    updatedAt:
      order.updatedAt instanceof Date
        ? order.updatedAt.toISOString()
        : order.updatedAt,
    ticketType: formattedTicketType,
    refund: (() => {
      const latestRefund = Array.isArray(order.refunds)
        ? order.refunds[0]
        : order.refund || null;
      if (!latestRefund) return null;

      const refundAmountStr =
        latestRefund.amount instanceof Prisma.Decimal
          ? latestRefund.amount.toFixed(2)
          : Number(latestRefund.amount || 0).toFixed(2);

      return {
        id: latestRefund.id,
        status: latestRefund.status,
        amount: refundAmountStr,
        reason: latestRefund.reason,
        rejectionReason: latestRefund.rejectionReason || null,
        chapaRefundRef: latestRefund.chapaRefundRef || null,
        createdAt:
          latestRefund.createdAt instanceof Date
            ? latestRefund.createdAt.toISOString()
            : latestRefund.createdAt,
        updatedAt:
          latestRefund.updatedAt instanceof Date
            ? latestRefund.updatedAt.toISOString()
            : latestRefund.updatedAt,
      };
    })(),
    payment: (() => {
      const latestPayment = Array.isArray(order.payments)
        ? order.payments[0]
        : order.payment || null;
      if (!latestPayment) return null;

      const paymentAmountStr =
        latestPayment.amount instanceof Prisma.Decimal
          ? latestPayment.amount.toFixed(2)
          : Number(latestPayment.amount || 0).toFixed(2);

      return {
        id: latestPayment.id,
        transactionId: latestPayment.transactionId,
        amount: paymentAmountStr,
        status: latestPayment.status,
        paymentMethod: latestPayment.paymentMethod || null,
        paidAt:
          latestPayment.paidAt instanceof Date
            ? latestPayment.paidAt.toISOString()
            : latestPayment.paidAt || null,
        createdAt:
          latestPayment.createdAt instanceof Date
            ? latestPayment.createdAt.toISOString()
            : latestPayment.createdAt,
        updatedAt:
          latestPayment.updatedAt instanceof Date
            ? latestPayment.updatedAt.toISOString()
            : latestPayment.updatedAt,
      };
    })(),
    tickets: (() => {
      if (order.status !== 'PAID' || !Array.isArray(order.tickets) || order.tickets.length === 0) {
        return null;
      }

      return order.tickets.map((ticket) => ({
        id: ticket.id,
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
      }));
    })(),
  };
}

/**
 * Domain hook executed whenever an order enters the PAID state.
 * Dispatches domain telemetry and provides an extension point for ticket generation.
 *
 * @param {object} tx Prisma transaction client
 * @param {object} order Order record
 * @returns {Promise<void>}
 */
export async function onOrderPaid(tx, order) {
  logger.info(
    { orderId: order.id, userId: order.userId },
    'Order marked as PAID; issuing tickets'
  );
  return await ticketService.issueTickets(tx, order);
}

/**
 * Creates an order and holds inventory for a specified ticket tier.
 * Runs inside a database transaction with row-level locking to prevent race conditions.
 *
 * @param {object} params
 * @param {string} params.userId Authenticated buyer UUID
 * @param {string} params.ticketTypeId Target ticket tier UUID
 * @param {number} params.quantity Number of tickets requested
 * @param {string} [params.userEmail] Recipient email
 * @param {string} [params.userName] Attendee display name
 * @param {object} [params.auditContext] Audit metadata (IP, user agent)
 * @returns {Promise<object>} Created or existing unexpired pending order
 */
export async function createOrder({
  userId,
  ticketTypeId,
  quantity,
  userEmail,
  userName,
  auditContext,
}) {
  let postCommitTask = null;

  const result = await withTransaction(async (tx) => {
    // 1. Idempotent check: return active pending order if user already has an unexpired hold
    const existingPending = await orderRepository.findUnexpiredPendingOrder(
      userId,
      ticketTypeId,
      tx
    );
    if (existingPending) {
      logger.info(
        { userId, ticketTypeId, orderId: existingPending.id },
        'Returning existing active pending hold for user and ticket tier'
      );
      return formatOrderResponse(existingPending);
    }

    // 2. Acquire exclusive row lock on ticket tier
    const lockedTier = await orderRepository.lockTicketType(ticketTypeId, tx);
    if (!lockedTier) {
      throw new NotFoundError('Ticket tier not found');
    }

    // 3. Validate parent event state
    const event = await eventRepository.findById(lockedTier.eventId, tx);
    if (!event) {
      throw new NotFoundError('Event associated with ticket tier not found');
    }

    if (
      event.status === EVENT_STATUS.CLOSED ||
      event.status === EVENT_STATUS.CANCELLED ||
      event.status === EVENT_STATUS.COMPLETED
    ) {
      throw new ConflictError(
        `Event is not open for ticket reservations (status: ${event.status})`
      );
    }

    if (event.status !== EVENT_STATUS.PUBLISHED) {
      throw new ConflictError('Tickets can only be reserved for published events');
    }

    if (event.moderationStatus === MODERATION_STATUS.REMOVED) {
      throw new ConflictError('Event has been removed and is unavailable for purchase');
    }

    if (new Date(event.endAt).getTime() <= Date.now()) {
      throw new ConflictError('Cannot reserve tickets for an event that has already ended');
    }

    // 4. Validate stock capacity
    const available = Number(lockedTier.quantity) - Number(lockedTier.soldQuantity);
    if (available < quantity) {
      throw new ConflictError(
        'Requested quantity exceeds available stock',
        'INSUFFICIENT_STOCK'
      );
    }

    // 5. Validate purchase limits across user's past and held orders
    if (lockedTier.purchaseLimit && lockedTier.purchaseLimit > 0) {
      const currentPurchasedOrHeld = await orderRepository.getUserPurchasedAndHeldQuantity(
        userId,
        ticketTypeId,
        tx
      );

      if (currentPurchasedOrHeld + quantity > lockedTier.purchaseLimit) {
        throw new ConflictError(
          `Purchase limit exceeded. You cannot reserve more than ${lockedTier.purchaseLimit} tickets for this tier`,
          'PURCHASE_LIMIT_EXCEEDED'
        );
      }
    }

    // 6. Reserve stock
    await inventory.reserve(tx, ticketTypeId, quantity);

    // 7. Calculate total amount
    const unitPrice = new Prisma.Decimal(lockedTier.price);
    const totalAmount = unitPrice.mul(quantity);

    // 8. Determine status and expiration
    const isFree = totalAmount.isZero();
    let status = 'PENDING';
    let expiresAt = null;

    if (isFree) {
      status = 'PAID';
      expiresAt = null;
    } else {
      status = 'PENDING';
      expiresAt = await orderRepository.calculateHoldExpiration(env.HOLD_MINUTES, tx);
    }

    // 9. Persist order
    const createdOrder = await orderRepository.create(
      {
        userId,
        ticketTypeId,
        quantity,
        totalAmount,
        status,
        expiresAt,
      },
      tx
    );

    // 10. Invoke downstream paid hook if free
    if (isFree) {
      const issuedTickets = await onOrderPaid(tx, {
        ...createdOrder,
        eventId: lockedTier.eventId,
      });

      postCommitTask = {
        type: 'TICKET_DELIVERY',
        orderId: createdOrder.id,
        userEmail,
        userName,
        tickets: issuedTickets,
      };
    }

    // 11. Write audit log entry
    await auditService.log(
      {
        userId,
        action: AUDIT_ACTIONS.ORDER_CREATED,
        entityType: AUDIT_ENTITIES.ORDER,
        entityId: createdOrder.id,
        metadata: {
          ticketTypeId,
          quantity,
          totalAmount: totalAmount.toString(),
          status,
          isFree,
        },
        ip: auditContext?.ip || null,
      },
      tx
    );

    return formatOrderResponse(createdOrder);
  });

  // Execute post-commit background tasks (e.g. ticket delivery email)
  if (postCommitTask?.type === 'TICKET_DELIVERY') {
    ticketService
      .dispatchOrderTicketEmail({
        orderId: postCommitTask.orderId,
        userEmail: postCommitTask.userEmail,
        userName: postCommitTask.userName,
        tickets: postCommitTask.tickets,
      })
      .catch((emailErr) => {
        logger.error(
          { orderId: postCommitTask.orderId, error: emailErr.message },
          'Failed to enqueue consolidated ticket delivery notification post-commit'
        );
      });
  }

  return result;
}

/**
 * Retrieves a paginated list of orders placed by a specific user.
 *
 * @param {string} userId UUID of the user
 * @param {object} queryOptions
 * @param {string} [queryOptions.status] OrderStatus filter
 * @param {number} [queryOptions.page=1]
 * @param {number} [queryOptions.limit=20]
 * @returns {Promise<{ orders: object[], meta: object }>}
 */
export async function getUserOrders(userId, queryOptions = {}) {
  const pagination = getPagination(queryOptions);

  const { orders, total } = await orderRepository.listByUserId(
    userId,
    {
      status: queryOptions.status,
      limit: pagination.take,
      offset: pagination.skip,
    }
  );

  return {
    orders: orders.map(formatOrderResponse),
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}

/**
 * Retrieves full details for a specific order. Enforces owner authorization.
 *
 * @param {string} orderId UUID of the order
 * @param {string} userId UUID of the requesting user
 * @returns {Promise<object>} Order details
 */
export async function getOrderById(orderId, userId) {
  const order = await orderRepository.findById(orderId);
  if (!order) {
    throw new NotFoundError('Order not found');
  }

  if (order.userId !== userId) {
    throw new ForbiddenError('You do not have permission to view this order');
  }

  return formatOrderResponse(order);
}

/**
 * Cancels a pending order and restores the held inventory back to available stock.
 *
 * @param {string} orderId UUID of the order
 * @param {string} userId UUID of the order owner
 * @param {object} [auditContext]
 * @returns {Promise<object>} Confirmation message and updated status
 */
export async function cancelOrder(orderId, userId, auditContext) {
  return withTransaction(async (tx) => {
    const order = await orderRepository.findById(orderId, tx);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (order.userId !== userId) {
      throw new ForbiddenError('You do not have permission to cancel this order');
    }

    if (order.status !== 'PENDING') {
      throw new ConflictError(
        `Cannot cancel order with status '${order.status}'. Only pending orders can be cancelled`
      );
    }

    // Lock ticket type row before modifying inventory
    await orderRepository.lockTicketType(order.ticketTypeId, tx);

    // Atomically cancel order
    const updatedCount = await orderRepository.cancelPendingOrder(orderId, tx);
    if (updatedCount === 0) {
      throw new ConflictError('Order is no longer in pending status');
    }

    // Release held inventory
    await inventory.release(tx, order.ticketTypeId, order.quantity);

    // Record cancellation in audit log
    await auditService.log(
      {
        userId,
        action: AUDIT_ACTIONS.ORDER_CANCELLED,
        entityType: AUDIT_ENTITIES.ORDER,
        entityId: order.id,
        metadata: {
          ticketTypeId: order.ticketTypeId,
          quantity: order.quantity,
          previousStatus: order.status,
        },
        ip: auditContext?.ip || null,
      },
      tx
    );

    return {
      id: order.id,
      status: 'CANCELLED',
      message: 'Order cancelled successfully and reserved inventory released',
    };
  });
}

export default {
  formatOrderResponse,
  onOrderPaid,
  createOrder,
  getUserOrders,
  getOrderById,
  cancelOrder,
};
