import { Prisma } from '@prisma/client';
import { prisma } from '../../database/client.js';

/**
 * Retrieves an organizer verification record by user ID.
 *
 * @param {string} userId User UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findByUserId(userId, db = prisma) {
  return db.organizerVerification.findUnique({
    where: { userId },
    include: {
      reviewer: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });
}

/**
 * Retrieves an organizer verification record by its primary key ID.
 *
 * @param {string} id Application UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findById(id, db = prisma) {
  return db.organizerVerification.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
          createdAt: true,
        },
      },
      reviewer: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });
}

/**
 * Creates a new organizer verification application record.
 *
 * @param {object} data
 * @param {string} data.userId User UUID
 * @param {string} data.applicantEmail Applicant email address
 * @param {string} data.businessName Organization or business name
 * @param {string} [data.phone] Contact phone number
 * @param {string} [data.description] Business description
 * @param {string} [data.documentUrl] Supporting document URL
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>} Created application record
 */
export async function create(data, db = prisma) {
  return db.organizerVerification.create({
    data: {
      userId: data.userId,
      applicantEmail: data.applicantEmail,
      businessName: data.businessName,
      phone: data.phone || null,
      description: data.description || null,
      documentUrl: data.documentUrl || null,
      status: 'PENDING',
      submittedAt: new Date(),
    },
  });
}

/**
 * Updates an organizer verification application by user ID (used for re-applying).
 *
 * @param {string} userId User UUID
 * @param {object} data Updated application fields
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>} Updated application record
 */
export async function updateByUserId(userId, data, db = prisma) {
  return db.organizerVerification.update({
    where: { userId },
    data,
  });
}

/**
 * Lists organizer verification applications with optional status filtering and pagination.
 *
 * @param {object} [params]
 * @param {string} [params.status] Filter by status (PENDING, APPROVED, REJECTED)
 * @param {number} [params.limit=20] Max records to return
 * @param {number} [params.offset=0] Number of records to skip
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ applications: Array<object>, total: number }>}
 */
export async function list({ status, limit = 20, offset = 0 } = {}, db = prisma) {
  const where = {};
  if (status) {
    where.status = status;
  }

  const [applications, total] = await Promise.all([
    db.organizerVerification.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { submittedAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
      },
    }),
    db.organizerVerification.count({ where }),
  ]);

  return { applications, total };
}

/**
 * Atomically updates verification status conditioned on the expected current status.
 * Used to prevent race conditions during concurrent admin reviews.
 *
 * @param {object} params
 * @param {string} params.id Application UUID
 * @param {string} params.expectedStatus Status that must match for update to proceed
 * @param {object} params.data Data payload to update
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ count: number }>} Count of affected records (1 on success, 0 on race condition/mismatch)
 */
export async function atomicUpdateStatus({ id, expectedStatus, data }, db = prisma) {
  return db.organizerVerification.updateMany({
    where: {
      id,
      status: expectedStatus,
    },
    data,
  });
}

/**
 * Retrieves high-level business metrics across all events owned by an organizer.
 *
 * @param {string} organizerId Organizer user UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function getOrganizerOverview(organizerId, db = prisma) {
  const [
    totalEvents,
    upcomingEvents,
    eventsByStatus,
    ticketsSold,
    successfulPayments,
    refundedPayments,
    refundsCount,
  ] = await Promise.all([
    db.event.count({
      where: { organizerId },
    }),
    db.event.count({
      where: {
        organizerId,
        status: 'PUBLISHED',
        startAt: { gt: new Date() },
      },
    }),
    db.event.groupBy({
      by: ['status'],
      where: { organizerId },
      _count: { id: true },
    }),
    db.ticket.count({
      where: {
        event: { organizerId },
        status: { in: ['VALID', 'USED'] },
      },
    }),
    db.payment.aggregate({
      where: {
        order: { ticketType: { event: { organizerId } } },
        status: 'SUCCESS',
      },
      _sum: {
        amount: true,
        platformFee: true,
        organizerAmount: true,
      },
      _count: { id: true },
    }),
    db.payment.aggregate({
      where: {
        order: { ticketType: { event: { organizerId } } },
        status: 'REFUNDED',
      },
      _sum: {
        amount: true,
      },
      _count: { id: true },
    }),
    db.refund.count({
      where: {
        order: { ticketType: { event: { organizerId } } },
      },
    }),
  ]);

  return {
    totalEvents,
    upcomingEvents,
    eventsByStatus,
    ticketsSold,
    successfulPayments,
    refundedPayments,
    refundsCount,
  };
}

/**
 * Retrieves event metadata and verifies existence.
 *
 * @param {string} id Event UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findEventById(id, db = prisma) {
  return db.event.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      status: true,
      startAt: true,
      endAt: true,
      organizerId: true,
    },
  });
}

/**
 * Retrieves per-event sales figures, ticket tier breakdowns, and refund aggregates.
 *
 * @param {string} eventId Event UUID
 * @param {object} [options]
 * @param {string} [options.from] ISO datetime lower boundary
 * @param {string} [options.to] ISO datetime upper boundary
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function getEventSalesSummary(eventId, { from, to } = {}, db = prisma) {
  const paymentWhere = {
    order: {
      ticketType: {
        eventId,
      },
    },
  };

  if (from || to) {
    paymentWhere.paidAt = {};
    if (from) paymentWhere.paidAt.gte = new Date(from);
    if (to) paymentWhere.paidAt.lte = new Date(to);
  }

  const [
    event,
    successfulPayments,
    refundedPayments,
    refundsByStatus,
    ticketTiers,
  ] = await Promise.all([
    findEventById(eventId, db),
    db.payment.aggregate({
      where: {
        ...paymentWhere,
        status: 'SUCCESS',
      },
      _sum: {
        amount: true,
        platformFee: true,
        organizerAmount: true,
      },
      _count: { id: true },
    }),
    db.payment.aggregate({
      where: {
        ...paymentWhere,
        status: 'REFUNDED',
      },
      _sum: {
        amount: true,
      },
      _count: { id: true },
    }),
    db.refund.groupBy({
      by: ['status'],
      where: {
        order: { ticketType: { eventId } },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.ticketType.findMany({
      where: { eventId },
      select: {
        id: true,
        name: true,
        price: true,
        quantity: true,
        soldQuantity: true,
      },
      orderBy: { price: 'asc' },
    }),
  ]);

  return {
    event,
    successfulPayments,
    refundedPayments,
    refundsByStatus,
    ticketTiers,
  };
}

/**
 * Retrieves paginated attendee records with search and filtering for an event.
 *
 * @param {string} eventId Event UUID
 * @param {object} [params]
 * @param {string} [params.search] Search substring across ticket code or attendee name/username
 * @param {string} [params.ticketTypeId] Filter by specific ticket tier UUID
 * @param {string} [params.status] Filter by ticket status
 * @param {boolean} [params.checkedIn] Filter by check-in completion
 * @param {number} [params.skip=0] Offset index
 * @param {number} [params.take=20] Limit count
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ tickets: Array<object>, total: number }>}
 */
export async function getEventAttendees(
  eventId,
  { search, ticketTypeId, status, checkedIn, skip = 0, take = 20 } = {},
  db = prisma
) {
  const where = {
    eventId,
    ...(ticketTypeId ? { order: { ticketTypeId } } : {}),
    ...(status ? { status } : {}),
    ...(checkedIn !== undefined
      ? checkedIn
        ? { checkedInAt: { not: null } }
        : { checkedInAt: null }
      : {}),
  };

  if (search) {
    where.OR = [
      { ticketCode: { contains: search, mode: 'insensitive' } },
      { order: { user: { name: { contains: search, mode: 'insensitive' } } } },
      { order: { user: { username: { contains: search, mode: 'insensitive' } } } },
    ];
  }

  const [tickets, total] = await Promise.all([
    db.ticket.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        ticketCode: true,
        status: true,
        checkedInAt: true,
        createdAt: true,
        order: {
          select: {
            id: true,
            createdAt: true,
            userId: true,
            user: {
              select: {
                id: true,
                name: true,
                username: true,
              },
            },
            ticketType: {
              select: {
                id: true,
                name: true,
                price: true,
              },
            },
          },
        },
      },
    }),
    db.ticket.count({ where }),
  ]);

  const userIds = [...new Set(tickets.map((t) => t.order?.userId).filter(Boolean))];
  const emailMap = new Map();

  if (userIds.length > 0) {
    const logs = await db.notificationLog.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, recipient: true },
      orderBy: { createdAt: 'desc' },
    });
    for (const log of logs) {
      if (!emailMap.has(log.userId) && log.recipient) {
        emailMap.set(log.userId, log.recipient);
      }
    }
  }

  const enrichedTickets = tickets.map((t) => ({
    ...t,
    order: t.order
      ? {
          ...t.order,
          user: t.order.user
            ? {
                ...t.order.user,
                email: emailMap.get(t.order.user.id) || null,
              }
            : null,
        }
      : null,
  }));

  return { tickets: enrichedTickets, total };
}

/**
 * Batched cursor-based query for streaming attendee export datasets with low memory footprint.
 *
 * @param {object} params
 * @param {string} params.eventId Event UUID
 * @param {string} [params.cursor] Starting record primary UUID cursor
 * @param {number} [params.take=500] Batch window size
 * @param {object} [params.filters] Search and status filters
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ items: Array<object>, nextCursor: string|null, hasMore: boolean }>}
 */
export async function streamEventAttendeesBatch(
  { eventId, cursor, take = 500, filters = {} },
  db = prisma
) {
  const where = {
    eventId,
    ...(filters.ticketTypeId ? { order: { ticketTypeId: filters.ticketTypeId } } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.checkedIn !== undefined
      ? filters.checkedIn
        ? { checkedInAt: { not: null } }
        : { checkedInAt: null }
      : {}),
  };

  if (filters.search) {
    where.OR = [
      { ticketCode: { contains: filters.search, mode: 'insensitive' } },
      { order: { user: { name: { contains: filters.search, mode: 'insensitive' } } } },
      { order: { user: { username: { contains: filters.search, mode: 'insensitive' } } } },
    ];
  }

  const queryArgs = {
    where,
    take: take + 1,
    orderBy: { id: 'asc' },
    select: {
      id: true,
      ticketCode: true,
      status: true,
      checkedInAt: true,
      createdAt: true,
      order: {
        select: {
          id: true,
          createdAt: true,
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
          ticketType: {
            select: {
              id: true,
              name: true,
              price: true,
            },
          },
        },
      },
    },
  };

  if (cursor) {
    queryArgs.cursor = { id: cursor };
    queryArgs.skip = 1;
  }

  const records = await db.ticket.findMany(queryArgs);
  const hasMore = records.length > take;
  const items = hasMore ? records.slice(0, take) : records;
  const nextCursor = hasMore ? items[items.length - 1].id : null;

  const userIds = [...new Set(items.map((t) => t.order?.userId).filter(Boolean))];
  const emailMap = new Map();

  if (userIds.length > 0) {
    const logs = await db.notificationLog.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, recipient: true },
      orderBy: { createdAt: 'desc' },
    });
    for (const log of logs) {
      if (!emailMap.has(log.userId) && log.recipient) {
        emailMap.set(log.userId, log.recipient);
      }
    }
  }

  const enrichedItems = items.map((t) => ({
    ...t,
    order: t.order
      ? {
          ...t.order,
          user: t.order.user
            ? {
                ...t.order.user,
                email: emailMap.get(t.order.user.id) || null,
              }
            : null,
        }
      : null,
  }));

  return { items: enrichedItems, nextCursor, hasMore };
}

/**
 * Aggregates analytical metrics including daily sales buckets, check-in percentages, and sell-through.
 *
 * @param {string} eventId Event UUID
 * @param {object} [options]
 * @param {string} [options.from] ISO datetime lower boundary
 * @param {string} [options.to] ISO datetime upper boundary
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function getEventAnalyticsData(eventId, { from, to } = {}, db = prisma) {
  const [
    event,
    totalTickets,
    validTickets,
    checkedInTickets,
    cancelledTickets,
    capacityAggregate,
    ordersCountByStatus,
  ] = await Promise.all([
    findEventById(eventId, db),
    db.ticket.count({ where: { eventId } }),
    db.ticket.count({ where: { eventId, status: { in: ['VALID', 'USED'] } } }),
    db.ticket.count({
      where: {
        eventId,
        status: { in: ['VALID', 'USED'] },
        checkedInAt: { not: null },
      },
    }),
    db.ticket.count({ where: { eventId, status: 'CANCELLED' } }),
    db.ticketType.aggregate({
      where: { eventId },
      _sum: {
        quantity: true,
        soldQuantity: true,
      },
    }),
    db.order.groupBy({
      by: ['status'],
      where: { ticketType: { eventId } },
      _count: { id: true },
    }),
  ]);

  const conditions = [
    Prisma.sql`tt.event_id = ${eventId}::uuid`,
    Prisma.sql`p.status = 'SUCCESS'`,
    Prisma.sql`p.paid_at IS NOT NULL`,
  ];

  if (from) {
    conditions.push(Prisma.sql`p.paid_at >= ${new Date(from)}`);
  }
  if (to) {
    conditions.push(Prisma.sql`p.paid_at <= ${new Date(to)}`);
  }

  const whereClause = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;

  const salesTrend = await db.$queryRaw`
    SELECT
      date_trunc('day', p.paid_at) AS "date",
      COALESCE(SUM(o.quantity), 0)::int AS "ticketsSold",
      COALESCE(SUM(p.amount), 0)::text AS "grossRevenue",
      COALESCE(SUM(p.platform_fee), 0)::text AS "platformFee",
      COALESCE(SUM(p.organizer_amount), 0)::text AS "netRevenue"
    FROM payments p
    JOIN orders o ON o.id = p.order_id
    JOIN ticket_types tt ON tt.id = o.ticket_type_id
    ${whereClause}
    GROUP BY date_trunc('day', p.paid_at)
    ORDER BY "date" ASC
  `;

  return {
    event,
    checkInStats: {
      totalTickets,
      validTickets,
      checkedInTickets,
      cancelledTickets,
    },
    capacityStats: {
      totalCapacity: capacityAggregate._sum.quantity || 0,
      totalSoldQuantity: capacityAggregate._sum.soldQuantity || 0,
    },
    ordersCountByStatus,
    salesTrend,
  };
}

/**
 * Relational projection for organizer payout records.
 */
const PAYOUT_PROJECTION = {
  id: true,
  organizerId: true,
  amount: true,
  status: true,
  bankCode: true,
  bankName: true,
  accountNumber: true,
  accountName: true,
  payoutReference: true,
  gatewayReference: true,
  failureReason: true,
  processedAt: true,
  createdAt: true,
  updatedAt: true,
};

/**
 * Calculates current available payout balance and minimum withdrawal limits for an organizer.
 *
 * @param {string} organizerId Organizer user UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{
 *   completedNetSales: import('@prisma/client').Prisma.Decimal,
 *   refundsDeducted: import('@prisma/client').Prisma.Decimal,
 *   totalPayoutsDeducted: import('@prisma/client').Prisma.Decimal,
 *   availableBalance: import('@prisma/client').Prisma.Decimal,
 *   minPayoutAmount: import('@prisma/client').Prisma.Decimal,
 *   activePayoutsCount: number,
 * }>}
 */
export async function getOrganizerPayoutBalance(organizerId, db = prisma) {
  const [salesSummary, payoutsAggregate, settings] = await Promise.all([
    db.$queryRaw`
      SELECT 
        COALESCE(SUM(p.organizer_amount) FILTER (WHERE p.status = 'SUCCESS'), 0)::numeric(12,2) AS "netSales",
        COALESCE(SUM(r.amount) FILTER (WHERE r.status = 'PROCESSED'), 0)::numeric(12,2) AS "refundsAmount"
      FROM events e
      JOIN ticket_types tt ON tt.event_id = e.id
      JOIN orders o ON o.ticket_type_id = tt.id
      LEFT JOIN payments p ON p.order_id = o.id
      LEFT JOIN refunds r ON r.order_id = o.id
      WHERE e.organizer_id = ${organizerId}::uuid
        AND e.status = 'COMPLETED'
    `,
    db.payout.aggregate({
      where: {
        organizerId,
        status: { in: ['PENDING', 'PROCESSING', 'COMPLETED'] },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.platformSettings.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { minPayoutAmount: true },
    }),
  ]);

  const row = salesSummary[0] || { netSales: '0.00', refundsAmount: '0.00' };
  const completedNetSales = new Prisma.Decimal(row.netSales || 0);
  const refundsDeducted = new Prisma.Decimal(row.refundsAmount || 0);
  const totalPayoutsDeducted = new Prisma.Decimal(payoutsAggregate._sum.amount || 0);
  const minPayoutAmount = new Prisma.Decimal(settings?.minPayoutAmount || 500);

  const rawAvailable = completedNetSales.sub(refundsDeducted).sub(totalPayoutsDeducted);
  const availableBalance = rawAvailable.isNegative() ? new Prisma.Decimal(0) : rawAvailable;

  return {
    completedNetSales,
    refundsDeducted,
    totalPayoutsDeducted,
    availableBalance,
    minPayoutAmount,
    activePayoutsCount: payoutsAggregate._count.id || 0,
  };
}

/**
 * Acquires an exclusive row-level lock on the organizer user record to serialize concurrent payout requests.
 *
 * @param {string} organizerId Organizer UUID
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @returns {Promise<object|null>}
 */
export async function lockOrganizerForPayout(organizerId, tx) {
  const rows = await tx.$queryRaw`
    SELECT id FROM users
    WHERE id = ${organizerId}::uuid
    FOR UPDATE
  `;
  return rows[0] || null;
}

/**
 * Creates a new payout disbursement record.
 *
 * @param {object} data
 * @param {string} data.organizerId
 * @param {import('@prisma/client').Prisma.Decimal|string|number} data.amount
 * @param {string} [data.status='PENDING']
 * @param {string} [data.bankCode]
 * @param {string} data.bankName
 * @param {string} data.accountNumber
 * @param {string} data.accountName
 * @param {string} data.payoutReference
 * @param {string} [data.gatewayReference]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function createPayout(data, db = prisma) {
  return db.payout.create({
    data: {
      organizerId: data.organizerId,
      amount: data.amount,
      status: data.status || 'PENDING',
      bankCode: data.bankCode || null,
      bankName: data.bankName,
      accountNumber: data.accountNumber,
      accountName: data.accountName,
      payoutReference: data.payoutReference,
      gatewayReference: data.gatewayReference || null,
    },
    select: PAYOUT_PROJECTION,
  });
}

/**
 * Retrieves a single payout record by UUID or unique payout reference.
 *
 * @param {string} id UUID or payoutReference
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findPayoutById(id, db = prisma) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  const where = isUuid ? { OR: [{ id }, { payoutReference: id }] } : { payoutReference: id };

  return db.payout.findFirst({
    where,
    select: PAYOUT_PROJECTION,
  });
}

/**
 * Retrieves a paginated list of payout records belonging to an organizer.
 *
 * @param {string} organizerId
 * @param {object} [params]
 * @param {string} [params.status]
 * @param {string} [params.from]
 * @param {string} [params.to]
 * @param {number} [params.page=1]
 * @param {number} [params.limit=20]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ payouts: Array<object>, total: number, page: number, limit: number }>}
 */
export async function listOrganizerPayouts(
  organizerId,
  { status, from, to, page = 1, limit = 20 } = {},
  db = prisma
) {
  const where = { organizerId };

  if (status) {
    where.status = status;
  }

  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to);
  }

  const offset = (page - 1) * limit;

  const [total, payouts] = await Promise.all([
    db.payout.count({ where }),
    db.payout.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
      select: PAYOUT_PROJECTION,
    }),
  ]);

  return { payouts, total, page, limit };
}

/**
 * Updates status and metadata on an existing payout record.
 *
 * @param {string} id Payout UUID
 * @param {object} data Fields to update
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function updatePayout(id, data, db = prisma) {
  return db.payout.update({
    where: { id },
    data,
    select: PAYOUT_PROJECTION,
  });
}

export default {
  findByUserId,
  findById,
  create,
  updateByUserId,
  list,
  atomicUpdateStatus,
  getOrganizerOverview,
  findEventById,
  getEventSalesSummary,
  getEventAttendees,
  streamEventAttendeesBatch,
  getEventAnalyticsData,
  getOrganizerPayoutBalance,
  lockOrganizerForPayout,
  createPayout,
  findPayoutById,
  listOrganizerPayouts,
  updatePayout,
};
