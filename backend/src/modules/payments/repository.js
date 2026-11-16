import { prisma } from '../../database/client.js';
import { DEFAULT_PLATFORM_FEE_PERCENT } from './constants.js';

/**
 * Standard relational projection for payment queries.
 */
const PAYMENT_INCLUDE = {
  order: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
      ticketType: {
        include: {
          event: {
            select: {
              id: true,
              title: true,
              venue: true,
              city: true,
              policies: true,
              startAt: true,
              endAt: true,
              organizerId: true,
            },
          },
        },
      },
    },
  },
};

/**
 * Retrieves the current database system time to prevent application server clock skew.
 *
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<Date>} Current PostgreSQL server timestamp
 */
export async function getDatabaseTime(db = prisma) {
  const rows = await db.$queryRaw`SELECT now() AS now`;
  return rows[0]?.now ? new Date(rows[0].now) : new Date();
}

/**
 * Retrieves the latest active platform fee percentage.
 *
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<number>} Commission percentage
 */
export async function getPlatformFeePercent(db = prisma) {
  const settings = await db.platformSettings.findFirst({
    orderBy: { createdAt: 'desc' },
  });

  if (!settings || settings.platformFeePercent === null || settings.platformFeePercent === undefined) {
    return DEFAULT_PLATFORM_FEE_PERCENT;
  }

  return Number(settings.platformFeePercent);
}

/**
 * Inserts a new payment record into the database.
 *
 * @param {object} data
 * @param {string} data.orderId UUID of the parent order
 * @param {string} data.transactionId Unique Chapa transaction reference
 * @param {import('@prisma/client').Prisma.Decimal|string|number} data.amount Total transaction amount
 * @param {string} [data.status='PENDING'] Initial payment status
 * @param {string} [data.paymentMethod] Payment method (e.g. Telebirr, Card)
 * @param {import('@prisma/client').Prisma.Decimal|string|number} data.platformFee Calculated platform service fee
 * @param {import('@prisma/client').Prisma.Decimal|string|number} data.organizerAmount Net revenue allocated to organizer
 * @param {Date|null} [data.paidAt] Timestamp of successful payment completion
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object>} Created payment record
 */
export async function createPayment(data, db = prisma) {
  return db.payment.create({
    data: {
      orderId: data.orderId,
      transactionId: data.transactionId,
      amount: data.amount,
      status: data.status || 'PENDING',
      paymentMethod: data.paymentMethod || null,
      platformFee: data.platformFee,
      organizerAmount: data.organizerAmount,
      paidAt: data.paidAt || null,
    },
    include: PAYMENT_INCLUDE,
  });
}

/**
 * Retrieves a single payment record by its UUID.
 *
 * @param {string} id UUID of the payment record
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object|null>} Payment record or null if not found
 */
export async function findById(id, db = prisma) {
  return db.payment.findUnique({
    where: { id },
    include: PAYMENT_INCLUDE,
  });
}

/**
 * Retrieves a payment record by its unique external Chapa transaction reference.
 *
 * @param {string} transactionId External transaction reference
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object|null>} Payment record or null if not found
 */
export async function findByTransactionId(transactionId, db = prisma) {
  return db.payment.findUnique({
    where: { transactionId },
    include: PAYMENT_INCLUDE,
  });
}

/**
 * Finds an active PENDING payment associated with a given order.
 *
 * @param {string} orderId UUID of the order
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object|null>} Active pending payment or null
 */
export async function findPendingByOrderId(orderId, db = prisma) {
  return db.payment.findFirst({
    where: {
      orderId,
      status: 'PENDING',
    },
    include: PAYMENT_INCLUDE,
  });
}

/**
 * Acquires an exclusive row lock on a payment record using its transaction reference.
 * Essential for serializing concurrent webhook deliveries and reconciliation jobs.
 *
 * @param {string} transactionId Transaction reference
 * @param {object} tx Prisma transaction client
 * @returns {Promise<object|null>} Locked payment record with camelCase fields
 */
export async function lockPaymentByTxRef(transactionId, tx) {
  const rows = await tx.$queryRaw`
    SELECT 
      id, 
      order_id AS "orderId", 
      transaction_id AS "transactionId", 
      amount, 
      status, 
      payment_method AS "paymentMethod", 
      platform_fee AS "platformFee", 
      organizer_amount AS "organizerAmount", 
      paid_at AS "paidAt"
    FROM payments
    WHERE transaction_id = ${transactionId}
    FOR UPDATE
  `;

  return rows[0] || null;
}

/**
 * Acquires an exclusive row lock on a payment record by its UUID.
 *
 * @param {string} id UUID of the payment record
 * @param {object} tx Prisma transaction client
 * @returns {Promise<object|null>} Locked payment record
 */
export async function lockPaymentById(id, tx) {
  const rows = await tx.$queryRaw`
    SELECT 
      id, 
      order_id AS "orderId", 
      transaction_id AS "transactionId", 
      amount, 
      status, 
      payment_method AS "paymentMethod", 
      platform_fee AS "platformFee", 
      organizer_amount AS "organizerAmount", 
      paid_at AS "paidAt"
    FROM payments
    WHERE id = ${id}::uuid
    FOR UPDATE
  `;

  return rows[0] || null;
}

/**
 * Updates an existing payment record.
 *
 * @param {string} id UUID of the payment record
 * @param {object} data Fields to update
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object>} Updated payment record
 */
export async function updatePayment(id, data, db = prisma) {
  return db.payment.update({
    where: { id },
    data,
    include: PAYMENT_INCLUDE,
  });
}

/**
 * Fetches and locks a batch of stale PENDING payments for automated reconciliation.
 *
 * @param {number} [staleMinutes=15] Age threshold in minutes
 * @param {number} [limit=50] Batch size
 * @param {object} tx Prisma transaction client
 * @returns {Promise<Array<object>>} Batch of locked stale payments
 */
export async function findStalePendingPayments(staleMinutes = 15, limit = 50, tx) {
  return tx.$queryRaw`
    SELECT 
      id, 
      order_id AS "orderId", 
      transaction_id AS "transactionId", 
      amount, 
      created_at AS "createdAt"
    FROM payments
    WHERE status = 'PENDING' 
      AND created_at <= (now() - make_interval(mins => ${staleMinutes}::int))
    ORDER BY created_at ASC
    LIMIT ${limit}
    FOR UPDATE SKIP LOCKED
  `;
}

/**
 * Standard relational projection for refund queries.
 */
export const REFUND_INCLUDE = {
  order: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
      ticketType: {
        include: {
          event: {
            select: {
              id: true,
              title: true,
              venue: true,
              city: true,
              policies: true,
              startAt: true,
              endAt: true,
              organizerId: true,
            },
          },
        },
      },
      tickets: {
        select: {
          id: true,
          ticketCode: true,
          status: true,
          checkedInAt: true,
        },
      },
    },
  },
  payment: true,
  requester: {
    select: {
      id: true,
      name: true,
      username: true,
    },
  },
  reviewer: {
    select: {
      id: true,
      name: true,
      username: true,
    },
  },
};

/**
 * Creates a new refund record.
 *
 * @param {object} data
 * @param {string} data.orderId UUID of the order
 * @param {string} data.paymentId UUID of the payment
 * @param {string} data.requestedBy UUID of requesting user
 * @param {import('@prisma/client').Prisma.Decimal|string|number} data.amount Refund amount
 * @param {string} data.reason Explanation for refund request
 * @param {string} [data.status='REQUESTED'] Initial refund status
 * @param {string} [data.reviewedBy] UUID of reviewer if pre-approved
 * @param {Date} [data.reviewedAt] Timestamp of review
 * @param {string} [data.rejectionReason] Reason if rejected
 * @param {string} [data.chapaRefundRef] External gateway reference
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object>} Created refund record
 */
export async function createRefund(data, db = prisma) {
  return db.refund.create({
    data: {
      orderId: data.orderId,
      paymentId: data.paymentId,
      requestedBy: data.requestedBy,
      amount: data.amount,
      reason: data.reason,
      status: data.status || 'REQUESTED',
      reviewedBy: data.reviewedBy || null,
      reviewedAt: data.reviewedAt || null,
      rejectionReason: data.rejectionReason || null,
      chapaRefundRef: data.chapaRefundRef || null,
    },
    include: REFUND_INCLUDE,
  });
}

/**
 * Finds a single refund record by its UUID.
 *
 * @param {string} id UUID of the refund
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object|null>} Refund record or null
 */
export async function findRefundById(id, db = prisma) {
  return db.refund.findUnique({
    where: { id },
    include: REFUND_INCLUDE,
  });
}

/**
 * Finds an active open refund (REQUESTED or APPROVED) for a given payment.
 *
 * @param {string} paymentId UUID of the payment
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object|null>} Existing open refund or null
 */
export async function findOpenRefundByPaymentId(paymentId, db = prisma) {
  return db.refund.findFirst({
    where: {
      paymentId,
      status: {
        in: ['REQUESTED', 'APPROVED'],
      },
    },
    include: REFUND_INCLUDE,
  });
}

/**
 * Retrieves a paginated list of refund requests with optional status filtering.
 *
 * @param {object} params
 * @param {string} [params.status] Optional filter by RefundStatus
 * @param {number} [params.page=1] Page number
 * @param {number} [params.limit=20] Items per page
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<{ refunds: Array<object>, total: number, page: number, limit: number }>}
 */
export async function findRefundsPaginated({ status, page = 1, limit = 20 } = {}, db = prisma) {
  const where = status ? { status } : {};
  const offset = (page - 1) * limit;

  const [total, refunds] = await Promise.all([
    db.refund.count({ where }),
    db.refund.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
      include: REFUND_INCLUDE,
    }),
  ]);

  return { refunds, total, page, limit };
}

/**
 * Updates an existing refund record.
 *
 * @param {string} id UUID of the refund
 * @param {object} data Fields to update
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object>} Updated refund record
 */
export async function updateRefund(id, data, db = prisma) {
  return db.refund.update({
    where: { id },
    data,
    include: REFUND_INCLUDE,
  });
}

/**
 * Acquires an exclusive row lock on a refund record within an active transaction.
 *
 * @param {string} id UUID of the refund
 * @param {object} tx Prisma transaction client
 * @returns {Promise<object|null>} Locked refund record with camelCase fields
 */
export async function lockRefundById(id, tx) {
  const rows = await tx.$queryRaw`
    SELECT 
      id, 
      order_id AS "orderId", 
      payment_id AS "paymentId", 
      requested_by AS "requestedBy", 
      amount, 
      reason, 
      status, 
      reviewed_by AS "reviewedBy", 
      reviewed_at AS "reviewedAt", 
      rejection_reason AS "rejectionReason", 
      chapa_refund_ref AS "chapaRefundRef", 
      created_at AS "createdAt", 
      updated_at AS "updatedAt"
    FROM refunds
    WHERE id = ${id}::uuid
    FOR UPDATE
  `;

  return rows[0] || null;
}

/**
 * Fetches and locks a batch of APPROVED refunds for asynchronous gateway processing.
 *
 * @param {number} [limit=20] Batch size
 * @param {object} tx Prisma transaction client
 * @returns {Promise<Array<object>>} Batch of locked approved refunds
 */
export async function lockApprovedRefundsBatch(limit = 20, tx) {
  return tx.$queryRaw`
    SELECT 
      id, 
      order_id AS "orderId", 
      payment_id AS "paymentId", 
      requested_by AS "requestedBy", 
      amount, 
      reason, 
      status, 
      reviewed_by AS "reviewedBy", 
      reviewed_at AS "reviewedAt", 
      rejection_reason AS "rejectionReason", 
      chapa_refund_ref AS "chapaRefundRef", 
      created_at AS "createdAt", 
      updated_at AS "updatedAt"
    FROM refunds
    WHERE status = 'APPROVED'
    ORDER BY created_at ASC
    LIMIT ${limit}
    FOR UPDATE SKIP LOCKED
  `;
}

export default {
  getDatabaseTime,
  getPlatformFeePercent,
  createPayment,
  findById,
  findByTransactionId,
  findPendingByOrderId,
  lockPaymentByTxRef,
  lockPaymentById,
  updatePayment,
  findStalePendingPayments,
  REFUND_INCLUDE,
  createRefund,
  findRefundById,
  findOpenRefundByPaymentId,
  findRefundsPaginated,
  updateRefund,
  lockRefundById,
  lockApprovedRefundsBatch,
};
