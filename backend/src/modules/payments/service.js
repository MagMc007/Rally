import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { withTransaction } from '../../database/client.js';
import { supabaseAdmin } from '../../config/supabase.js';
import * as paymentRepository from './repository.js';
import * as orderRepository from '../orders/repository.js';
import * as inventory from '../orders/inventory.js';
import * as chapaClient from '../../integrations/chapa/client.js';
import * as ticketService from '../tickets/service.js';
import * as auditService from '../audit/service.js';
import { registerCancellationSubscriber } from '../events/service.js';
import { notify } from '../notifications/service.js';
import { buildPaginationMeta } from '../../utils/pagination.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  AppError,
} from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { env } from '../../config/env.js';
import { chapaConfig } from '../../config/chapa.js';
import {
  PAYMENT_STATUS,
  REFUND_STATUS,
  REFUND_ERROR_CODES,
  PAYMENT_CURRENCY,
  DEFAULT_PLATFORM_FEE_PERCENT,
  HOLD_EXPIRATION_BUFFER_SECONDS,
  REFUND_CUTOFF_HOURS_BEFORE_EVENT,
  DEFAULT_REFUND_BATCH_SIZE,
} from './constants.js';

/**
 * Builds the Chapa hosted-checkout return URL for a specific order.
 * Uses FRONTEND_URL + /orders/:orderId?checkout=returned so the attendee
 * lands on the matching confirmation page. Falls back to CHAPA_RETURN_URL
 * when FRONTEND_URL is missing or blank.
 *
 * @param {string} orderId
 * @param {string} [frontendUrl=env.FRONTEND_URL]
 * @returns {string}
 */
export function buildChapaReturnUrl(orderId, frontendUrl = env.FRONTEND_URL) {
  const frontendBase =
    typeof frontendUrl === 'string' && frontendUrl.trim()
      ? frontendUrl.replace(/\/+$/, '')
      : '';

  if (!frontendBase) {
    return chapaConfig.returnUrl;
  }

  return `${frontendBase}/orders/${orderId}?checkout=returned`;
}

/**
 * Calculates platform commission and net organizer revenue using precise decimal arithmetic.
 * Ensures platform fee + organizer amount exactly equals the total order amount.
 *
 * @param {import('@prisma/client').Prisma.Decimal|string|number} amount Total transaction amount
 * @param {number|string} [feePercent=DEFAULT_PLATFORM_FEE_PERCENT] Platform commission percentage
 * @returns {{ platformFee: import('@prisma/client').Prisma.Decimal, organizerAmount: import('@prisma/client').Prisma.Decimal }}
 */
export function calculateFees(amount, feePercent = DEFAULT_PLATFORM_FEE_PERCENT) {
  const totalAmount = new Prisma.Decimal(amount);
  const percent = new Prisma.Decimal(feePercent);

  // platform_fee = total * (fee_percent / 100), rounded half-up to 2 decimal places
  const platformFee = totalAmount
    .mul(percent)
    .div(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  // organizer_amount = total - platform_fee (preserves exact penny balance)
  const organizerAmount = totalAmount.sub(platformFee);

  return {
    platformFee,
    organizerAmount,
  };
}

/**
 * Generates an unpredictable, human-readable external transaction reference for Chapa.
 *
 * @param {string} orderId UUID of the target order
 * @returns {string} Unique transaction reference
 */
export function generateTransactionReference(orderId) {
  const orderPrefix = orderId.replace(/-/g, '').slice(0, 6);
  const entropy = crypto.randomBytes(4).toString('hex');
  return `rly_${orderPrefix}_${entropy}`;
}

/**
 * Formats a payment record into a clean, serialized DTO.
 *
 * @param {object} payment Payment database record
 * @returns {object} Formatted payment response
 */
export function formatPaymentResponse(payment) {
  if (!payment) return null;

  return {
    id: payment.id,
    orderId: payment.orderId,
    transactionId: payment.transactionId,
    amount: payment.amount?.toString() || '0.00',
    currency: PAYMENT_CURRENCY,
    status: payment.status,
    paymentMethod: payment.paymentMethod || null,
    platformFee: payment.platformFee?.toString() || '0.00',
    organizerAmount: payment.organizerAmount?.toString() || '0.00',
    paidAt: payment.paidAt instanceof Date ? payment.paidAt.toISOString() : payment.paidAt,
    createdAt: payment.createdAt instanceof Date ? payment.createdAt.toISOString() : payment.createdAt,
    updatedAt: payment.updatedAt instanceof Date ? payment.updatedAt.toISOString() : payment.updatedAt,
    order: payment.order
      ? {
          id: payment.order.id,
          status: payment.order.status,
          totalAmount: payment.order.totalAmount?.toString(),
          ticketType: payment.order.ticketType
            ? {
                id: payment.order.ticketType.id,
                name: payment.order.ticketType.name,
                event: payment.order.ticketType.event
                  ? {
                      id: payment.order.ticketType.event.id,
                      title: payment.order.ticketType.event.title,
                      venue: payment.order.ticketType.event.venue,
                      city: payment.order.ticketType.event.city,
                      location: [payment.order.ticketType.event.venue, payment.order.ticketType.event.city].filter(Boolean).join(', ') || payment.order.ticketType.event.location || '',
                      policies: payment.order.ticketType.event.policies || null,
                    }
                  : undefined,
              }
            : undefined,
        }
      : undefined,
  };
}

/**
 * Initiates payment checkout for a held order.
 * Validates order ownership, hold window, computes fees, inserts payment record,
 * and calls the Chapa payment gateway outside the database transaction.
 *
 * @param {object} params
 * @param {string} params.userId Authenticated buyer UUID
 * @param {string} [params.email] Buyer email address
 * @param {string} [params.name] Buyer display name
 * @param {string} params.orderId UUID of the order to pay for
 * @param {object} [params.auditContext] Metadata for audit logging (IP, user agent)
 * @returns {Promise<{
 *   paymentId: string,
 *   transactionId: string,
 *   checkoutUrl: string,
 *   amount: string,
 *   currency: string,
 *   status: string
 * }>}
 */
export async function initiatePayment({ userId, email, name, orderId, auditContext }) {
  if (!orderId) {
    throw new AppError(400, 'MISSING_ORDER_ID', 'Order ID is required to initiate payment');
  }

  // 1. Retrieve and validate the order
  const order = await orderRepository.findById(orderId);
  if (!order) {
    throw new NotFoundError('Order not found');
  }

  if (order.userId !== userId) {
    throw new ForbiddenError('You do not have permission to pay for this order');
  }

  if (order.status !== 'PENDING') {
    throw new ConflictError(
      `Cannot initiate payment for an order with status ${order.status}`,
      'INVALID_ORDER_STATUS'
    );
  }

  const orderAmount = new Prisma.Decimal(order.totalAmount);
  if (orderAmount.lte(0)) {
    throw new AppError(
      400,
      'INVALID_PAYMENT_AMOUNT',
      'Free orders do not require payment processing'
    );
  }

  // 2. Validate hold expiration using database server time to eliminate clock skew
  const dbTime = await paymentRepository.getDatabaseTime();
  const bufferMs = HOLD_EXPIRATION_BUFFER_SECONDS * 1000;
  if (order.expiresAt && new Date(order.expiresAt).getTime() - dbTime.getTime() <= bufferMs) {
    throw new ConflictError(
      'Order checkout hold has expired or is about to expire. Please create a new order.',
      'ORDER_EXPIRED'
    );
  }

  // 3. Retrieve platform fee percentage and compute immutable fee split
  const feePercent = await paymentRepository.getPlatformFeePercent();
  const { platformFee, organizerAmount } = calculateFees(orderAmount, feePercent);

  // 4. Check for an existing PENDING payment on this order
  const existingPending = await paymentRepository.findPendingByOrderId(orderId);
  let activePaymentRecord = null;
  let txRef = null;

  if (existingPending) {
    // Generate a fresh transaction reference for this attempt and update existing pending row
    txRef = generateTransactionReference(orderId);
    activePaymentRecord = await paymentRepository.updatePayment(existingPending.id, {
      transactionId: txRef,
      platformFee,
      organizerAmount,
    });

    logger.info(
      { orderId, paymentId: activePaymentRecord.id, txRef },
      'Refreshed existing pending payment reference for order'
    );
  } else {
    txRef = generateTransactionReference(orderId);

    try {
      activePaymentRecord = await withTransaction(async (tx) => {
        // Guard against race conditions using partial unique index
        return paymentRepository.createPayment(
          {
            orderId,
            transactionId: txRef,
            amount: orderAmount,
            status: PAYMENT_STATUS.PENDING,
            platformFee,
            organizerAmount,
          },
          tx
        );
      });
    } catch (error) {
      // P2002 unique constraint violation on payments_one_pending_per_order_idx
      if (error?.code === 'P2002' || error?.message?.includes('payments_one_pending_per_order_idx')) {
        logger.warn(
          { orderId },
          'Concurrent payment initiation detected; fetching existing pending payment'
        );
        activePaymentRecord = await paymentRepository.findPendingByOrderId(orderId);
        if (!activePaymentRecord) {
          throw error;
        }
        txRef = activePaymentRecord.transactionId;
      } else {
        throw error;
      }
    }
  }

  // 5. Call external Chapa API outside the database transaction
  const payerEmail = email || `user_${userId.slice(0, 8)}@rally.events`;
  const payerFirstName = name ? name.split(' ')[0] : 'Customer';
  const payerLastName = name && name.split(' ').length > 1 ? name.split(' ').slice(1).join(' ') : '';
  const eventTitle = order.ticketType?.event?.title || 'Rally Event';

  const chapaResponse = await chapaClient.initializePayment({
    amount: orderAmount.toString(),
    currency: PAYMENT_CURRENCY,
    email: payerEmail,
    firstName: payerFirstName,
    lastName: payerLastName,
    txRef,
    returnUrl: buildChapaReturnUrl(orderId),
    customization: {
      title: eventTitle,
      description: `Payment for ${order.quantity} ticket(s) - ${order.ticketType?.name || 'General Admission'}`,
    },
  });

  return {
    paymentId: activePaymentRecord.id,
    orderId,
    transactionId: txRef,
    checkoutUrl: chapaResponse.checkoutUrl,
    amount: orderAmount.toString(),
    currency: PAYMENT_CURRENCY,
    status: PAYMENT_STATUS.PENDING,
  };
}

/**
 * Retrieves the status and details of a payment by its unique ID.
 * Enforces ownership or administrator privileges.
 *
 * @param {object} params
 * @param {string} params.userId Authenticated user UUID
 * @param {string} params.userRole Authenticated user role
 * @param {string} params.paymentId UUID of the payment record
 * @returns {Promise<object>} Formatted payment response
 */
export async function getPaymentById({ userId, userRole, paymentId }) {
  if (!paymentId) {
    throw new AppError(400, 'MISSING_PAYMENT_ID', 'Payment ID is required');
  }

  const payment = await paymentRepository.findById(paymentId);
  if (!payment) {
    throw new NotFoundError('Payment record not found');
  }

  const isOwner = payment.order?.userId === userId;
  const isAdmin = userRole === 'ADMIN';

  if (!isOwner && !isAdmin) {
    throw new ForbiddenError('You do not have access to view this payment');
  }

  return formatPaymentResponse(payment);
}

/**
 * Processes a verified payment transaction inside a database transaction.
 * Acquires row-level locks, guarantees idempotency, evaluates amount integrity,
 * issues ticket fulfillment, and recovers late payments for expired holds.
 *
 * @param {object} verifiedData Normalized verification response from Chapa
 * @param {string} verifiedData.txRef External transaction reference
 * @param {string} verifiedData.status Transaction status ('success', 'failed', etc.)
 * @param {string} verifiedData.amount Verified amount in ETB
 * @param {string} [verifiedData.paymentMethod] Payment instrument (e.g. Telebirr, Card)
 * @returns {Promise<{
 *   processed: boolean,
 *   idempotent?: boolean,
 *   status?: string,
 *   orderStatus?: string,
 *   rescued?: boolean,
 *   needsRefund?: boolean,
 *   reason?: string
 * }>}
 */
export async function processVerifiedPayment(verifiedData) {
  const { txRef, status: verifiedStatus, amount: verifiedAmountStr, paymentMethod } = verifiedData;

  if (!txRef) {
    throw new AppError(400, 'MISSING_TX_REF', 'Transaction reference is required for payment fulfillment');
  }

  let postCommitTask = null;

  const result = await withTransaction(async (tx) => {
    // 1. Lock payment row with SELECT ... FOR UPDATE
    const payment = await paymentRepository.lockPaymentByTxRef(txRef, tx);
    if (!payment) {
      logger.warn({ txRef }, 'Payment not found in database during verification processing');
      return { processed: false, reason: 'PAYMENT_NOT_FOUND' };
    }

    // 2. Idempotency Check: if already SUCCESS, no-op
    if (payment.status === PAYMENT_STATUS.SUCCESS) {
      logger.info(
        { txRef, paymentId: payment.id },
        'Payment is already recorded as SUCCESS; skipping duplicate processing'
      );
      return { processed: true, idempotent: true, status: PAYMENT_STATUS.SUCCESS };
    }

    // 3. Amount integrity verification using Decimal
    const expectedAmount = new Prisma.Decimal(payment.amount);
    const actualAmount = new Prisma.Decimal(verifiedAmountStr || '0');

    if (!expectedAmount.equals(actualAmount)) {
      logger.error(
        { txRef, expected: expectedAmount.toString(), actual: actualAmount.toString() },
        'Payment amount mismatch detected during verification'
      );

      await paymentRepository.updatePayment(
        payment.id,
        { status: PAYMENT_STATUS.FAILED },
        tx
      );

      await auditService.log(
        {
          userId: null,
          action: AUDIT_ACTIONS.PAYMENT_FAILED,
          entityType: AUDIT_ENTITIES.PAYMENT,
          entityId: payment.id,
          metadata: {
            reason: 'AMOUNT_MISMATCH',
            expectedAmount: expectedAmount.toString(),
            verifiedAmount: actualAmount.toString(),
          },
        },
        tx
      );

      return { processed: false, reason: 'AMOUNT_MISMATCH' };
    }

    // 4. Handle non-successful status from gateway
    const isSuccess = verifiedStatus?.toLowerCase() === 'success';

    if (!isSuccess) {
      await paymentRepository.updatePayment(
        payment.id,
        { status: PAYMENT_STATUS.FAILED },
        tx
      );

      await auditService.log(
        {
          userId: null,
          action: AUDIT_ACTIONS.PAYMENT_FAILED,
          entityType: AUDIT_ENTITIES.PAYMENT,
          entityId: payment.id,
          metadata: {
            txRef,
            gatewayStatus: verifiedStatus,
          },
        },
        tx
      );

      return { processed: true, status: PAYMENT_STATUS.FAILED };
    }

    // 5. Successful payment flow
    const now = await paymentRepository.getDatabaseTime(tx);

    await paymentRepository.updatePayment(
      payment.id,
      {
        status: PAYMENT_STATUS.SUCCESS,
        paidAt: now,
        paymentMethod: paymentMethod || 'chapa',
      },
      tx
    );

    // Lock the parent order
    const order = await orderRepository.lockOrder(payment.orderId, tx);
    if (!order) {
      logger.error({ orderId: payment.orderId }, 'Order not found for locked payment');
      return { processed: false, reason: 'ORDER_NOT_FOUND' };
    }

    if (order.status === 'PENDING') {
      // Normal path: order hold is still active
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: 'PAID',
          expiresAt: null,
        },
      });

      await orderRepository.lockTicketType(order.ticketTypeId, tx);

      // Issue tickets atomically inside the payment transaction
      const issuedTickets = await ticketService.issueTickets(tx, order);

      await auditService.log(
        {
          userId: order.userId,
          action: AUDIT_ACTIONS.PAYMENT_SUCCEEDED,
          entityType: AUDIT_ENTITIES.PAYMENT,
          entityId: payment.id,
          metadata: {
            orderId: order.id,
            amount: expectedAmount.toString(),
            transactionId: txRef,
            paymentMethod,
            ticketsCount: issuedTickets.length,
          },
        },
        tx
      );

      postCommitTask = {
        type: 'TICKET_DELIVERY',
        orderId: order.id,
        userId: order.userId,
        amount: expectedAmount.toString(),
        quantity: order.quantity,
        tickets: issuedTickets,
      };

      return {
        processed: true,
        status: PAYMENT_STATUS.SUCCESS,
        orderStatus: 'PAID',
        ticketsCount: issuedTickets.length,
      };
    } else if (order.status === 'CANCELLED') {
      // Late payment path: hold expired while buyer was on payment gateway
      logger.warn(
        { orderId: order.id, txRef },
        'Late payment received for expired/cancelled order; checking stock availability'
      );

      const lockedTier = await orderRepository.lockTicketType(order.ticketTypeId, tx);
      const available = lockedTier ? Number(lockedTier.quantity) - Number(lockedTier.soldQuantity) : 0;

      if (available >= order.quantity) {
        // Stock remains: re-reserve inventory and honour the purchase
        await tx.ticketType.update({
          where: { id: order.ticketTypeId },
          data: {
            soldQuantity: { increment: order.quantity },
          },
        });

        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'PAID',
            expiresAt: null,
          },
        });

        // Issue tickets atomically for rescued late payment
        const issuedTickets = await ticketService.issueTickets(tx, order);

        await auditService.log(
          {
            userId: order.userId,
            action: AUDIT_ACTIONS.PAYMENT_SUCCEEDED,
            entityType: AUDIT_ENTITIES.PAYMENT,
            entityId: payment.id,
            metadata: {
              orderId: order.id,
              amount: expectedAmount.toString(),
              transactionId: txRef,
              latePaymentRescued: true,
              ticketsCount: issuedTickets.length,
            },
          },
          tx
        );

        postCommitTask = {
          type: 'TICKET_DELIVERY',
          orderId: order.id,
          userId: order.userId,
          amount: expectedAmount.toString(),
          quantity: order.quantity,
          latePaymentRescued: true,
          tickets: issuedTickets,
        };

        return {
          processed: true,
          status: PAYMENT_STATUS.SUCCESS,
          orderStatus: 'PAID',
          rescued: true,
          ticketsCount: issuedTickets.length,
        };
      } else {
        // Overbooked: stock is exhausted; mark order as REFUNDED / flag for refund
        logger.error(
          { orderId: order.id, txRef, available, requested: order.quantity },
          'Late payment overbooked: stock sold out. Marking order for refund.'
        );

        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'REFUNDED',
          },
        });

        await paymentRepository.createRefund(
          {
            orderId: order.id,
            paymentId: payment.id,
            requestedBy: order.userId,
            amount: expectedAmount,
            reason: 'Late payment overbooked: stock was exhausted upon verification',
            status: REFUND_STATUS.APPROVED,
          },
          tx
        );

        await auditService.log(
          {
            userId: order.userId,
            action: AUDIT_ACTIONS.PAYMENT_SUCCEEDED,
            entityType: AUDIT_ENTITIES.ORDER,
            entityId: order.id,
            metadata: {
              status: 'NEEDS_REFUND',
              reason: 'LATE_PAYMENT_OVERBOOKED',
              paymentId: payment.id,
              amount: expectedAmount.toString(),
            },
          },
          tx
        );

        postCommitTask = {
          type: 'OVERBOOKED_REFUND_ALERT',
          orderId: order.id,
          userId: order.userId,
          paymentId: payment.id,
          amount: expectedAmount.toString(),
        };

        return {
          processed: true,
          status: PAYMENT_STATUS.SUCCESS,
          orderStatus: 'REFUNDED',
          needsRefund: true,
        };
      }
    } else {
      // Order is already in terminal state
      logger.info(
        { orderId: order.id, status: order.status },
        'Order is already in a non-pending final state'
      );
      return { processed: true, status: payment.status, orderStatus: order.status };
    }
  });

  // Execute post-commit asynchronous background tasks
  if (postCommitTask?.type === 'TICKET_DELIVERY') {
    ticketService
      .dispatchOrderTicketEmail({
        orderId: postCommitTask.orderId,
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
 * Formats a refund database entity into a clean response DTO.
 *
 * @param {object} refund Refund record from repository
 * @returns {object|null} Formatted refund payload
 */
export function formatRefundResponse(refund) {
  if (!refund) return null;

  const amountStr =
    refund.amount instanceof Prisma.Decimal
      ? refund.amount.toFixed(2)
      : Number(refund.amount || 0).toFixed(2);

  return {
    id: refund.id,
    orderId: refund.orderId,
    paymentId: refund.paymentId,
    requestedBy: refund.requestedBy,
    amount: amountStr,
    currency: PAYMENT_CURRENCY,
    reason: refund.reason,
    status: refund.status,
    reviewedBy: refund.reviewedBy || null,
    reviewedAt:
      refund.reviewedAt instanceof Date
        ? refund.reviewedAt.toISOString()
        : refund.reviewedAt || null,
    rejectionReason: refund.rejectionReason || null,
    chapaRefundRef: refund.chapaRefundRef || null,
    createdAt:
      refund.createdAt instanceof Date
        ? refund.createdAt.toISOString()
        : refund.createdAt,
    updatedAt:
      refund.updatedAt instanceof Date
        ? refund.updatedAt.toISOString()
        : refund.updatedAt,
    requester: refund.requester
      ? {
          id: refund.requester.id,
          name: refund.requester.name,
          username: refund.requester.username,
        }
      : undefined,
    reviewer: refund.reviewer
      ? {
          id: refund.reviewer.id,
          name: refund.reviewer.name,
          username: refund.reviewer.username,
        }
      : undefined,
    order: refund.order
      ? {
          id: refund.order.id,
          status: refund.order.status,
          totalAmount:
            refund.order.totalAmount instanceof Prisma.Decimal
              ? refund.order.totalAmount.toFixed(2)
              : Number(refund.order.totalAmount || 0).toFixed(2),
          ticketType: refund.order.ticketType
            ? {
                id: refund.order.ticketType.id,
                name: refund.order.ticketType.name,
                event: refund.order.ticketType.event
                  ? {
                      id: refund.order.ticketType.event.id,
                      title: refund.order.ticketType.event.title,
                      venue: refund.order.ticketType.event.venue,
                      city: refund.order.ticketType.event.city,
                      location: [refund.order.ticketType.event.venue, refund.order.ticketType.event.city].filter(Boolean).join(', ') || refund.order.ticketType.event.location || '',
                      policies: refund.order.ticketType.event.policies || null,
                      startAt:
                        refund.order.ticketType.event.startAt instanceof Date
                          ? refund.order.ticketType.event.startAt.toISOString()
                          : refund.order.ticketType.event.startAt,
                    }
                  : undefined,
              }
            : undefined,
        }
      : undefined,
  };
}

/**
 * Submits a new refund request on an eligible successful payment.
 *
 * @param {object} params
 * @param {string} params.paymentId UUID of the payment record
 * @param {object} params.callerUser Authenticated user context
 * @param {string} params.reason Customer refund reason
 * @param {object} [params.auditContext] Audit logging metadata
 * @returns {Promise<object>} Formatted created refund DTO
 */
export async function requestRefund({ paymentId, callerUser, reason, auditContext }) {
  const payment = await paymentRepository.findById(paymentId);
  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  // Ownership verification: users may only request refunds for their own purchases
  if (callerUser.role !== 'ADMIN' && payment.order?.userId !== callerUser.id) {
    throw new ForbiddenError('You do not have permission to request a refund for this payment');
  }

  // Eligibility Check 1: Payment must be SUCCESS
  if (payment.status !== PAYMENT_STATUS.SUCCESS) {
    throw new ConflictError(
      'Only successful payments can be refunded',
      REFUND_ERROR_CODES.PAYMENT_NOT_SUCCESSFUL
    );
  }

  // Eligibility Check 2: Order must be PAID
  if (payment.order?.status !== 'PAID') {
    throw new ConflictError(
      'Only paid orders can be refunded',
      REFUND_ERROR_CODES.ORDER_NOT_PAID
    );
  }

  // Eligibility Check 3: Event cutoff window
  const event = payment.order?.ticketType?.event;
  if (event?.startAt) {
    const eventStart = new Date(event.startAt);
    const cutoffMs = REFUND_CUTOFF_HOURS_BEFORE_EVENT * 60 * 60 * 1000;
    if (Date.now() >= eventStart.getTime() - cutoffMs) {
      throw new ConflictError(
        'Refund cutoff window has expired for this event',
        REFUND_ERROR_CODES.EVENT_ALREADY_STARTED
      );
    }
  }

  // Eligibility Check 4: No tickets from this order may be used or checked in
  const tickets = payment.order?.tickets || [];
  const hasUsedTickets = tickets.some(
    (ticket) => ticket.status === 'USED' || ticket.checkedInAt !== null
  );
  if (hasUsedTickets) {
    throw new ConflictError(
      'Cannot request refund for tickets that have already been used or checked in',
      REFUND_ERROR_CODES.TICKET_ALREADY_USED
    );
  }

  // Eligibility Check 5: No open refund request already exists for this payment
  const existingOpen = await paymentRepository.findOpenRefundByPaymentId(paymentId);
  if (existingOpen) {
    throw new ConflictError(
      'An open refund request already exists for this payment',
      REFUND_ERROR_CODES.REFUND_ALREADY_OPEN
    );
  }

  const created = await withTransaction(async (tx) => {
    const refund = await paymentRepository.createRefund(
      {
        orderId: payment.orderId,
        paymentId: payment.id,
        requestedBy: callerUser.id,
        amount: payment.amount,
        reason,
        status: REFUND_STATUS.REQUESTED,
      },
      tx
    );

    await auditService.log(
      {
        userId: callerUser.id,
        action: AUDIT_ACTIONS.REFUND_REQUESTED,
        entityType: AUDIT_ENTITIES.REFUND,
        entityId: refund.id,
        metadata: {
          paymentId: payment.id,
          orderId: payment.orderId,
          amount: payment.amount.toString(),
          reason,
        },
      },
      tx
    );

    return refund;
  });

  return formatRefundResponse(created);
}

/**
 * Approves and processes a refund using the 3-phase execution architecture.
 * Decouples external Chapa gateway I/O from database transactions.
 *
 * @param {object} params
 * @param {string} params.refundId UUID of the refund record
 * @param {object} params.adminUser Authenticated administrator context
 * @param {object} [params.auditContext] Audit metadata
 * @returns {Promise<object>} Formatted processed refund DTO
 */
export async function approveRefund({ refundId, adminUser, auditContext }) {
  // ----------------------------------------------------
  // Phase 1: Interactive Transaction (Validation & Locking)
  // ----------------------------------------------------
  const phase1 = await withTransaction(async (tx) => {
    const lockedRefund = await paymentRepository.lockRefundById(refundId, tx);
    if (!lockedRefund) {
      throw new NotFoundError('Refund record not found');
    }

    if (
      lockedRefund.status !== REFUND_STATUS.REQUESTED &&
      lockedRefund.status !== REFUND_STATUS.APPROVED &&
      lockedRefund.status !== REFUND_STATUS.FAILED
    ) {
      throw new ConflictError(
        `Cannot approve refund with status '${lockedRefund.status}'`,
        REFUND_ERROR_CODES.INVALID_REFUND_STATUS
      );
    }

    const lockedPayment = await paymentRepository.lockPaymentById(lockedRefund.paymentId, tx);
    if (!lockedPayment || lockedPayment.status !== PAYMENT_STATUS.SUCCESS) {
      throw new ConflictError(
        'Associated payment is not in a refundable state',
        REFUND_ERROR_CODES.PAYMENT_NOT_SUCCESSFUL
      );
    }

    const lockedOrder = await orderRepository.lockOrder(lockedRefund.orderId, tx);
    if (!lockedOrder || (lockedOrder.status !== 'PAID' && lockedOrder.status !== 'CANCELLED')) {
      throw new ConflictError(
        'Associated order is not in a refundable state',
        REFUND_ERROR_CODES.ORDER_NOT_PAID
      );
    }

    // Guard: ensure zero tickets have checked in
    const usedTicket = await tx.ticket.findFirst({
      where: {
        orderId: lockedRefund.orderId,
        OR: [{ status: 'USED' }, { checkedInAt: { not: null } }],
      },
    });

    if (usedTicket) {
      throw new ConflictError(
        'Cannot approve refund for tickets that have already been checked in',
        REFUND_ERROR_CODES.TICKET_ALREADY_USED
      );
    }

    const updatedRefund = await paymentRepository.updateRefund(
      refundId,
      {
        status: REFUND_STATUS.APPROVED,
        reviewedBy: adminUser.id,
        reviewedAt: new Date(),
      },
      tx
    );

    await auditService.log(
      {
        userId: adminUser.id,
        action: AUDIT_ACTIONS.REFUND_APPROVED,
        entityType: AUDIT_ENTITIES.REFUND,
        entityId: refundId,
        metadata: {
          reviewedBy: adminUser.id,
          amount: lockedRefund.amount.toString(),
        },
      },
      tx
    );

    return {
      refund: updatedRefund,
      payment: lockedPayment,
      order: lockedOrder,
    };
  });

  // ----------------------------------------------------
  // Phase 2: Remote Gateway Execution (Outside Transaction)
  // ----------------------------------------------------
  let chapaResponse = null;
  let chapaError = null;

  try {
    chapaResponse = await chapaClient.refundPayment({
      txRef: phase1.payment.transactionId,
      amount: phase1.refund.amount,
      reason: phase1.refund.reason,
      idempotencyKey: refundId,
    });
  } catch (err) {
    chapaError = err;
    logger.error(
      { refundId, txRef: phase1.payment.transactionId, error: err.message },
      'Chapa refund gateway execution failed'
    );
  }

  // ----------------------------------------------------
  // Phase 3: Interactive Transaction (State Finalization)
  // ----------------------------------------------------
  let postCommitEmail = null;

  const phase3 = await withTransaction(async (tx) => {
    if (chapaError) {
      const failed = await paymentRepository.updateRefund(
        refundId,
        {
          status: REFUND_STATUS.FAILED,
          rejectionReason: `Gateway failure: ${chapaError.message || 'Unknown error'}`,
        },
        tx
      );

      await auditService.log(
        {
          userId: adminUser.id,
          action: AUDIT_ACTIONS.REFUND_FAILED,
          entityType: AUDIT_ENTITIES.REFUND,
          entityId: refundId,
          metadata: {
            error: chapaError.message,
          },
        },
        tx
      );

      return { success: false, refund: failed };
    }

    await paymentRepository.lockRefundById(refundId, tx);
    await paymentRepository.lockPaymentById(phase1.payment.id, tx);
    await orderRepository.lockOrder(phase1.order.id, tx);
    await orderRepository.lockTicketType(phase1.order.ticketTypeId, tx);

    const chapaRefundRef =
      chapaResponse?.reference ||
      chapaResponse?.tx_ref ||
      chapaResponse?.id ||
      `chapa_ref_${refundId.slice(0, 8)}`;

    const processedRefund = await paymentRepository.updateRefund(
      refundId,
      {
        status: REFUND_STATUS.PROCESSED,
        chapaRefundRef: String(chapaRefundRef),
      },
      tx
    );

    await paymentRepository.updatePayment(
      phase1.payment.id,
      {
        status: PAYMENT_STATUS.REFUNDED,
      },
      tx
    );

    await tx.order.update({
      where: { id: phase1.order.id },
      data: { status: 'REFUNDED' },
    });

    await tx.ticket.updateMany({
      where: { orderId: phase1.order.id },
      data: { status: 'CANCELLED' },
    });

    await inventory.release(tx, phase1.order.ticketTypeId, phase1.order.quantity);

    await auditService.log(
      {
        userId: adminUser.id,
        action: AUDIT_ACTIONS.REFUND_PROCESSED,
        entityType: AUDIT_ENTITIES.REFUND,
        entityId: refundId,
        metadata: {
          chapaRefundRef,
          amount: processedRefund.amount.toString(),
        },
      },
      tx
    );

    postCommitEmail = {
      userId: processedRefund.requestedBy,
      orderId: phase1.order.id,
      amount: processedRefund.amount.toString(),
      customerName: processedRefund.order?.user?.name || processedRefund.requester?.name,
      eventTitle: processedRefund.order?.ticketType?.event?.title,
    };

    return { success: true, refund: processedRefund };
  });

  if (!phase3.success) {
    throw new AppError(
      502,
      REFUND_ERROR_CODES.GATEWAY_REFUND_FAILED,
      `Chapa payment gateway refund failed: ${chapaError?.message || 'Gateway error'}`
    );
  }

  // Dispatch post-commit customer notification
  if (postCommitEmail) {
    try {
      const { data } = await supabaseAdmin.auth.admin.getUserById(postCommitEmail.userId);
      const recipientEmail = data?.user?.email;
      if (recipientEmail) {
        notify.refundStatus({
          to: recipientEmail,
          userId: postCommitEmail.userId,
          orderId: postCommitEmail.orderId,
          orderNumber: postCommitEmail.orderId.slice(0, 8),
          customerName: postCommitEmail.customerName || 'Valued Customer',
          eventTitle: postCommitEmail.eventTitle || 'Event',
          refundStatus: REFUND_STATUS.PROCESSED,
          currency: PAYMENT_CURRENCY,
          amount: postCommitEmail.amount,
          reason: 'Your refund has been approved and processed successfully.',
        }).catch((emailErr) => {
          logger.error({ refundId, error: emailErr.message }, 'Failed to enqueue refund processed notification');
        });
      }
    } catch (err) {
      logger.warn({ refundId, error: err.message }, 'Failed to lookup recipient email for refund notification');
    }
  }

  return formatRefundResponse(phase3.refund);
}

/**
 * Rejects a requested refund with mandatory reviewer reasoning.
 *
 * @param {object} params
 * @param {string} params.refundId UUID of the refund record
 * @param {object} params.adminUser Authenticated administrator context
 * @param {string} params.rejectionReason Explanation for rejection
 * @param {object} [params.auditContext] Audit metadata
 * @returns {Promise<object>} Formatted rejected refund DTO
 */
export async function rejectRefund({ refundId, adminUser, rejectionReason, auditContext }) {
  let userEmail = null;
  let userName = null;
  let eventTitle = null;
  let orderId = null;
  let refundAmount = null;

  const rejected = await withTransaction(async (tx) => {
    const locked = await paymentRepository.lockRefundById(refundId, tx);
    if (!locked) {
      throw new NotFoundError('Refund record not found');
    }

    if (locked.status !== REFUND_STATUS.REQUESTED) {
      throw new ConflictError(
        `Cannot reject refund with status '${locked.status}'`,
        REFUND_ERROR_CODES.INVALID_REFUND_STATUS
      );
    }

    const updated = await paymentRepository.updateRefund(
      refundId,
      {
        status: REFUND_STATUS.REJECTED,
        reviewedBy: adminUser.id,
        reviewedAt: new Date(),
        rejectionReason,
      },
      tx
    );

    await auditService.log(
      {
        userId: adminUser.id,
        action: AUDIT_ACTIONS.REFUND_REJECTED,
        entityType: AUDIT_ENTITIES.REFUND,
        entityId: refundId,
        metadata: {
          reviewedBy: adminUser.id,
          rejectionReason,
        },
      },
      tx
    );

    orderId = updated.orderId;
    refundAmount = updated.amount?.toString();
    userName = updated.order?.user?.name || updated.requester?.name;
    eventTitle = updated.order?.ticketType?.event?.title;

    return updated;
  });

  // Post-commit notification to user
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(rejected.requestedBy);
    userEmail = data?.user?.email;
    if (userEmail) {
      notify.refundStatus({
        to: userEmail,
        userId: rejected.requestedBy,
        orderId,
        orderNumber: orderId.slice(0, 8),
        customerName: userName || 'Valued Customer',
        eventTitle: eventTitle || 'Event',
        refundStatus: REFUND_STATUS.REJECTED,
        currency: PAYMENT_CURRENCY,
        amount: refundAmount || '0.00',
        reason: rejectionReason,
      }).catch((emailErr) => {
        logger.error({ refundId, error: emailErr.message }, 'Failed to enqueue refund rejection email');
      });
    }
  } catch (err) {
    logger.warn({ refundId, error: err.message }, 'Failed to lookup user email for refund rejection email');
  }

  return formatRefundResponse(rejected);
}

/**
 * Creates and immediately processes a direct administrative refund.
 *
 * @param {object} params
 * @param {string} params.paymentId UUID of the payment record
 * @param {object} params.adminUser Authenticated administrator context
 * @param {string} [params.reason] Reason for direct refund
 * @param {object} [params.auditContext] Audit metadata
 * @returns {Promise<object>} Formatted processed refund DTO
 */
export async function directRefund({ paymentId, adminUser, reason, auditContext }) {
  const payment = await paymentRepository.findById(paymentId);
  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  if (payment.status !== PAYMENT_STATUS.SUCCESS) {
    throw new ConflictError(
      'Only successful payments can be refunded',
      REFUND_ERROR_CODES.PAYMENT_NOT_SUCCESSFUL
    );
  }

  if (payment.order?.status !== 'PAID') {
    throw new ConflictError(
      'Only paid orders can be refunded',
      REFUND_ERROR_CODES.ORDER_NOT_PAID
    );
  }

  const existingOpen = await paymentRepository.findOpenRefundByPaymentId(paymentId);
  if (existingOpen) {
    throw new ConflictError(
      'An open refund request already exists for this payment',
      REFUND_ERROR_CODES.REFUND_ALREADY_OPEN
    );
  }

  const createdRefund = await withTransaction(async (tx) => {
    const refund = await paymentRepository.createRefund(
      {
        orderId: payment.orderId,
        paymentId: payment.id,
        requestedBy: adminUser.id,
        amount: payment.amount,
        reason: reason || 'Direct administrative refund',
        status: REFUND_STATUS.REQUESTED,
      },
      tx
    );

    await auditService.log(
      {
        userId: adminUser.id,
        action: AUDIT_ACTIONS.REFUND_REQUESTED,
        entityType: AUDIT_ENTITIES.REFUND,
        entityId: refund.id,
        metadata: {
          directAdminRefund: true,
          paymentId: payment.id,
          orderId: payment.orderId,
          amount: payment.amount.toString(),
        },
      },
      tx
    );

    return refund;
  });

  return approveRefund({
    refundId: createdRefund.id,
    adminUser,
    auditContext,
  });
}

/**
 * Retrieves a paginated list of refund requests with optional status filtering.
 *
 * @param {object} [filters={}] Query parameters
 * @param {string} [filters.status] Status filter
 * @param {number} [filters.page=1] Page number
 * @param {number} [filters.limit=20] Items per page
 * @returns {Promise<{ refunds: Array<object>, meta: object }>}
 */
export async function listRefunds({ status, page = 1, limit = 20 } = {}) {
  const { refunds, total } = await paymentRepository.findRefundsPaginated({
    status,
    page,
    limit,
  });

  return {
    refunds: refunds.map(formatRefundResponse),
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Processes a batch of APPROVED refunds in the background for mass operations.
 *
 * @param {number} [limit=DEFAULT_REFUND_BATCH_SIZE] Batch processing limit
 * @returns {Promise<{ processed: number, succeeded: number, failed: number }>}
 */
export async function processApprovedRefundBatch(limit = DEFAULT_REFUND_BATCH_SIZE) {
  const batch = await withTransaction(async (tx) => {
    return paymentRepository.lockApprovedRefundsBatch(limit, tx);
  });

  if (!batch || batch.length === 0) {
    return { processed: 0, succeeded: 0, failed: 0 };
  }

  let succeeded = 0;
  let failed = 0;

  for (const refund of batch) {
    try {
      const payment = await paymentRepository.findById(refund.paymentId);
      if (!payment) {
        throw new Error('Payment not found for approved refund');
      }

      // External gateway call outside database transaction
      const chapaResponse = await chapaClient.refundPayment({
        txRef: payment.transactionId,
        amount: refund.amount,
        reason: refund.reason || 'Event cancellation refund',
        idempotencyKey: refund.id,
      });

      // State finalization in transaction with status re-verification to prevent duplicate execution
      let finalized = false;
      await withTransaction(async (tx) => {
        const lockedRefund = await paymentRepository.lockRefundById(refund.id, tx);
        if (!lockedRefund || lockedRefund.status !== REFUND_STATUS.APPROVED) {
          logger.info(
            { refundId: refund.id, status: lockedRefund?.status },
            'Skipping batch refund finalization because record is no longer APPROVED'
          );
          return;
        }

        await paymentRepository.lockPaymentById(payment.id, tx);
        const order = await orderRepository.lockOrder(refund.orderId, tx);
        if (order) {
          await orderRepository.lockTicketType(order.ticketTypeId, tx);
        }

        const chapaRefundRef =
          chapaResponse?.reference ||
          chapaResponse?.tx_ref ||
          chapaResponse?.id ||
          `batch_ref_${refund.id.slice(0, 8)}`;

        await paymentRepository.updateRefund(
          refund.id,
          {
            status: REFUND_STATUS.PROCESSED,
            chapaRefundRef: String(chapaRefundRef),
          },
          tx
        );

        await paymentRepository.updatePayment(
          payment.id,
          { status: PAYMENT_STATUS.REFUNDED },
          tx
        );

        if (order) {
          await tx.order.update({
            where: { id: order.id },
            data: { status: 'REFUNDED' },
          });

          await tx.ticket.updateMany({
            where: { orderId: order.id },
            data: { status: 'CANCELLED' },
          });

          await inventory.release(tx, order.ticketTypeId, order.quantity);
        }

        await auditService.log(
          {
            userId: refund.reviewedBy || refund.requestedBy,
            action: AUDIT_ACTIONS.REFUND_PROCESSED,
            entityType: AUDIT_ENTITIES.REFUND,
            entityId: refund.id,
            metadata: {
              batchProcessed: true,
              chapaRefundRef,
            },
          },
          tx
        );

        finalized = true;
      });

      if (finalized) {
        succeeded += 1;
      }
    } catch (err) {
      failed += 1;
      logger.error(
        { refundId: refund.id, error: err.message },
        'Batch refund worker item failed'
      );

      await withTransaction(async (tx) => {
        const lockedRefund = await paymentRepository.lockRefundById(refund.id, tx);
        if (!lockedRefund || lockedRefund.status !== REFUND_STATUS.APPROVED) {
          return;
        }

        await paymentRepository.updateRefund(
          refund.id,
          {
            status: REFUND_STATUS.FAILED,
            rejectionReason: `Batch execution failure: ${err.message}`,
          },
          tx
        );

        await auditService.log(
          {
            userId: refund.reviewedBy || refund.requestedBy,
            action: AUDIT_ACTIONS.REFUND_FAILED,
            entityType: AUDIT_ENTITIES.REFUND,
            entityId: refund.id,
            metadata: {
              batchProcessed: true,
              error: err.message,
            },
          },
          tx
        );
      }).catch((logErr) => {
        logger.error({ refundId: refund.id, error: logErr.message }, 'Failed to record batch refund failure');
      });
    }
  }

  return { processed: batch.length, succeeded, failed };
}

/**
 * Cascade domain handler invoked within an event cancellation transaction.
 * Automatically generates pre-approved refund records for all paid orders
 * and cancels active tickets.
 *
 * @param {object} params
 * @param {string} params.eventId UUID of the cancelled event
 * @param {import('@prisma/client').Prisma.TransactionClient} params.tx Active transaction client
 * @param {string} [params.cancellationReason] Cancellation explanation
 * @param {string} params.actorId Actor initiating the cancellation
 */
export async function handleEventCancellationRefunds({
  eventId,
  tx,
  cancellationReason,
  actorId,
}) {
  logger.info(
    { eventId, actorId },
    'Executing event cancellation refund cascade hook'
  );

  // 1. Invalidate active check-in tickets for the cancelled event
  await tx.ticket.updateMany({
    where: { eventId },
    data: { status: 'CANCELLED' },
  });

  // 2. Invalidate any pending holds for this event
  await tx.order.updateMany({
    where: {
      status: 'PENDING',
      ticketType: { eventId },
    },
    data: { status: 'CANCELLED' },
  });

  // 3. Retrieve all paid orders belonging to the cancelled event
  const paidOrders = await tx.order.findMany({
    where: {
      status: 'PAID',
      ticketType: { eventId },
    },
    include: {
      payments: {
        where: { status: PAYMENT_STATUS.SUCCESS },
        take: 1,
      },
      refunds: {
        where: {
          status: {
            in: [REFUND_STATUS.REQUESTED, REFUND_STATUS.APPROVED, REFUND_STATUS.PROCESSED],
          },
        },
        take: 1,
      },
    },
  });

  const reasonText = `Event cancelled by organizer: ${cancellationReason || 'No reason provided'}`;

  for (const order of paidOrders) {
    const payment = order.payments[0];
    if (!payment) continue;

    const existingRefund = order.refunds[0];
    if (existingRefund) {
      if (existingRefund.status === REFUND_STATUS.REQUESTED) {
        await tx.refund.update({
          where: { id: existingRefund.id },
          data: {
            status: REFUND_STATUS.APPROVED,
            reviewedBy: actorId,
            reviewedAt: new Date(),
            reason: reasonText,
          },
        });
      }
    } else {
      await tx.refund.create({
        data: {
          orderId: order.id,
          paymentId: payment.id,
          requestedBy: actorId,
          amount: payment.amount,
          reason: reasonText,
          status: REFUND_STATUS.APPROVED,
          reviewedBy: actorId,
          reviewedAt: new Date(),
        },
      });
    }

    await auditService.log(
      {
        userId: actorId,
        action: AUDIT_ACTIONS.REFUND_APPROVED,
        entityType: AUDIT_ENTITIES.ORDER,
        entityId: order.id,
        metadata: {
          eventCancellation: true,
          eventId,
          paymentId: payment.id,
        },
      },
      tx
    );
  }

  logger.info(
    { eventId, paidOrdersCount: paidOrders.length },
    'Event cancellation cascade successfully created/approved refunds'
  );
}

// Automatically subscribe to event cancellations on module initialization
registerCancellationSubscriber(handleEventCancellationRefunds);

export default {
  calculateFees,
  generateTransactionReference,
  buildChapaReturnUrl,
  formatPaymentResponse,
  initiatePayment,
  getPaymentById,
  processVerifiedPayment,
  formatRefundResponse,
  requestRefund,
  approveRefund,
  rejectRefund,
  directRefund,
  listRefunds,
  processApprovedRefundBatch,
  handleEventCancellationRefunds,
};
