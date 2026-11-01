import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { withTransaction } from '../../database/client.js';
import * as paymentRepository from './repository.js';
import * as orderRepository from '../orders/repository.js';
import * as chapaClient from '../../integrations/chapa/client.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  AppError,
} from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import {
  PAYMENT_STATUS,
  PAYMENT_CURRENCY,
  DEFAULT_PLATFORM_FEE_PERCENT,
  HOLD_EXPIRATION_BUFFER_SECONDS,
} from './constants.js';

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
  const orderPrefix = orderId.replace(/-/g, '').slice(0, 8);
  const entropy = crypto.randomBytes(4).toString('hex');
  return `rally_${orderPrefix}_${entropy}`;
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
                      location: payment.order.ticketType.event.location,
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

export default {
  calculateFees,
  generateTransactionReference,
  formatPaymentResponse,
  initiatePayment,
  getPaymentById,
};
