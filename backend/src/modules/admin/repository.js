import { Prisma } from '@prisma/client';
import { prisma } from '../../database/client.js';

/**
 * Common projection for transaction list view.
 */
const TRANSACTION_LIST_INCLUDE = {
  order: {
    select: {
      id: true,
      quantity: true,
      totalAmount: true,
      status: true,
      createdAt: true,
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
          event: {
            select: {
              id: true,
              title: true,
              organizerId: true,
              organizer: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                  organizerVerification: {
                    select: {
                      businessName: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  refunds: {
    select: {
      id: true,
      amount: true,
      status: true,
      createdAt: true,
    },
  },
};

/**
 * Comprehensive projection for transaction deep-inspection view.
 */
const TRANSACTION_DETAIL_INCLUDE = {
  order: {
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
      ticketType: {
        include: {
          event: {
            select: {
              id: true,
              title: true,
              description: true,
              venue: true,
              city: true,
              policies: true,
              startAt: true,
              endAt: true,
              status: true,
              organizerId: true,
              organizer: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                  organizerVerification: {
                    select: {
                      businessName: true,
                      applicantEmail: true,
                    },
                  },
                },
              },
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
          createdAt: true,
        },
      },
    },
  },
  refunds: {
    include: {
      reviewer: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  },
};

/**
 * Retrieves platform-wide summary metrics for executive dashboard.
 *
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function getPlatformOverview(db = prisma) {
  const [
    totalUsers,
    usersByRole,
    approvedOrganizers,
    pendingOrganizerApplications,
    totalEvents,
    eventsByStatus,
    flaggedEvents,
    successfulPayments,
    refundedPayments,
    pendingRefundRequests,
    processedRefunds,
    completedPayouts,
    pendingPayoutsCount,
  ] = await Promise.all([
    db.user.count(),
    db.user.groupBy({
      by: ['role'],
      _count: { id: true },
    }),
    db.user.count({
      where: { role: 'ORGANIZER' },
    }),
    db.organizerVerification.count({
      where: { status: 'PENDING' },
    }),
    db.event.count(),
    db.event.groupBy({
      by: ['status'],
      _count: { id: true },
    }),
    db.event.count({
      where: { moderationStatus: 'FLAGGED' },
    }),
    db.payment.aggregate({
      where: { status: 'SUCCESS' },
      _sum: {
        amount: true,
        platformFee: true,
        organizerAmount: true,
      },
      _count: { id: true },
    }),
    db.payment.aggregate({
      where: { status: 'REFUNDED' },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.refund.count({
      where: { status: 'REQUESTED' },
    }),
    db.refund.aggregate({
      where: { status: 'PROCESSED' },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.payout.aggregate({
      where: { status: 'COMPLETED' },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.payout.count({
      where: { status: { in: ['PENDING', 'PROCESSING'] } },
    }),
  ]);

  return {
    totalUsers,
    usersByRole,
    approvedOrganizers,
    pendingOrganizerApplications,
    totalEvents,
    eventsByStatus,
    flaggedEvents,
    successfulPayments,
    refundedPayments,
    pendingRefundRequests,
    processedRefunds,
    completedPayouts,
    pendingPayoutsCount,
  };
}

/**
 * Retrieves a paginated list of transactions with relational context.
 *
 * @param {object} params
 * @param {string} [params.status]
 * @param {string} [params.startDate]
 * @param {string} [params.endDate]
 * @param {string} [params.organizerId]
 * @param {string} [params.search]
 * @param {number} [params.page=1]
 * @param {number} [params.limit=20]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ transactions: Array<object>, total: number, page: number, limit: number }>}
 */
export async function listTransactions(
  { status, startDate, endDate, organizerId, search, page = 1, limit = 20 } = {},
  db = prisma
) {
  const where = {};

  if (status) {
    where.status = status;
  }

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) where.createdAt.lte = new Date(endDate);
  }

  if (organizerId) {
    where.order = {
      ticketType: {
        event: {
          organizerId,
        },
      },
    };
  }

  if (search) {
    where.OR = [
      { transactionId: { contains: search, mode: 'insensitive' } },
      { order: { user: { name: { contains: search, mode: 'insensitive' } } } },
      { order: { user: { username: { contains: search, mode: 'insensitive' } } } },
    ];
  }

  const offset = (page - 1) * limit;

  const [total, transactions] = await Promise.all([
    db.payment.count({ where }),
    db.payment.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
      include: TRANSACTION_LIST_INCLUDE,
    }),
  ]);

  return { transactions, total, page, limit };
}

/**
 * Retrieves detailed entity projection for a single transaction by UUID or transaction reference.
 *
 * @param {string} id UUID or transactionId
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findTransactionById(id, db = prisma) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  const where = isUuid ? { OR: [{ id }, { transactionId: id }] } : { transactionId: id };

  const transaction = await db.payment.findFirst({
    where,
    include: TRANSACTION_DETAIL_INCLUDE,
  });

  if (!transaction) return null;

  // Resolve buyer email from notifications log if available
  let buyerEmail = null;
  if (transaction.order?.userId) {
    const log = await db.notificationLog.findFirst({
      where: { userId: transaction.order.userId },
      select: { recipient: true },
      orderBy: { createdAt: 'desc' },
    });
    buyerEmail = log?.recipient || null;
  }

  return {
    ...transaction,
    buyerEmail,
  };
}

/**
 * Retrieves aggregated settlement overview grouped by organizer for completed events.
 *
 * @param {object} params
 * @param {string} [params.from]
 * @param {string} [params.to]
 * @param {string} [params.search]
 * @param {number} [params.page=1]
 * @param {number} [params.limit=20]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ items: Array<object>, total: number, page: number, limit: number }>}
 */
export async function getOrganizerSettlementsOverview(
  { from, to, search, page = 1, limit = 20 } = {},
  db = prisma
) {
  const offset = (page - 1) * limit;

  // Query organizers matching search criteria
  const organizerWhere = {
    role: 'ORGANIZER',
  };

  if (search) {
    organizerWhere.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { username: { contains: search, mode: 'insensitive' } },
      { organizerVerification: { businessName: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const [total, organizers] = await Promise.all([
    db.user.count({ where: organizerWhere }),
    db.user.findMany({
      where: organizerWhere,
      take: limit,
      skip: offset,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        username: true,
        createdAt: true,
        organizerVerification: {
          select: {
            businessName: true,
            applicantEmail: true,
          },
        },
      },
    }),
  ]);

  if (organizers.length === 0) {
    return { items: [], total, page, limit };
  }

  const organizerIds = organizers.map((org) => org.id);

  // Compute completed event financials per organizer using tagged raw SQL aggregate
  const eventFilter = Prisma.sql`e.status = 'COMPLETED'`;
  const fromFilter = from ? Prisma.sql`AND p.paid_at >= ${new Date(from)}` : Prisma.empty;
  const toFilter = to ? Prisma.sql`AND p.paid_at <= ${new Date(to)}` : Prisma.empty;

  const summaryRows = await db.$queryRaw`
    SELECT 
      e.organizer_id AS "organizerId",
      COUNT(DISTINCT e.id)::int AS "completedEventsCount",
      COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'SUCCESS'), 0)::numeric(12,2) AS "grossSales",
      COALESCE(SUM(p.platform_fee) FILTER (WHERE p.status = 'SUCCESS'), 0)::numeric(12,2) AS "platformFees",
      COALESCE(SUM(p.organizer_amount) FILTER (WHERE p.status = 'SUCCESS'), 0)::numeric(12,2) AS "netSales",
      COALESCE(SUM(r.amount) FILTER (WHERE r.status = 'PROCESSED'), 0)::numeric(12,2) AS "refundsAmount",
      COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'SUCCESS')::int AS "successfulPaymentsCount"
    FROM events e
    JOIN ticket_types tt ON tt.event_id = e.id
    JOIN orders o ON o.ticket_type_id = tt.id
    LEFT JOIN payments p ON p.order_id = o.id
    LEFT JOIN refunds r ON r.order_id = o.id
    WHERE e.organizer_id IN (${Prisma.join(organizerIds)})
      AND ${eventFilter}
      ${fromFilter}
      ${toFilter}
    GROUP BY e.organizer_id
  `;

  const summaryMap = new Map();
  for (const row of summaryRows) {
    summaryMap.set(row.organizerId, row);
  }

  const items = organizers.map((org) => {
    const stats = summaryMap.get(org.id) || {
      completedEventsCount: 0,
      grossSales: '0.00',
      platformFees: '0.00',
      netSales: '0.00',
      refundsAmount: '0.00',
      successfulPaymentsCount: 0,
    };

    const gross = new Prisma.Decimal(stats.grossSales);
    const fees = new Prisma.Decimal(stats.platformFees);
    const net = new Prisma.Decimal(stats.netSales);
    const refunded = new Prisma.Decimal(stats.refundsAmount);
    const payable = net.sub(refunded);

    return {
      organizer: {
        id: org.id,
        name: org.name,
        username: org.username,
        businessName: org.organizerVerification?.businessName || null,
        email: org.organizerVerification?.applicantEmail || null,
      },
      completedEventsCount: stats.completedEventsCount,
      successfulPaymentsCount: stats.successfulPaymentsCount,
      grossSales: gross.toFixed(2),
      platformFees: fees.toFixed(2),
      netSales: net.toFixed(2),
      refundsAmount: refunded.toFixed(2),
      netPayableBalance: payable.isNegative() ? '0.00' : payable.toFixed(2),
    };
  });

  return { items, total, page, limit };
}

/**
 * Retrieves detailed event-level settlement ledger for a specific organizer.
 *
 * @param {string} organizerId
 * @param {object} [options]
 * @param {string} [options.from]
 * @param {string} [options.to]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function getOrganizerSettlementDetail(organizerId, { from, to } = {}, db = prisma) {
  const organizer = await db.user.findUnique({
    where: { id: organizerId },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      createdAt: true,
      organizerVerification: {
        select: {
          businessName: true,
          applicantEmail: true,
          phone: true,
        },
      },
    },
  });

  if (!organizer) return null;

  // Retrieve events owned by this organizer
  const eventWhere = {
    organizerId,
    status: { in: ['PUBLISHED', 'COMPLETED', 'CLOSED'] },
  };

  const events = await db.event.findMany({
    where: eventWhere,
    orderBy: { startAt: 'desc' },
    select: {
      id: true,
      title: true,
      status: true,
      startAt: true,
      endAt: true,
      ticketTypes: {
        select: {
          id: true,
          name: true,
          price: true,
          quantity: true,
          soldQuantity: true,
        },
      },
    },
  });

  const eventIds = events.map((e) => e.id);

  if (eventIds.length === 0) {
    return {
      organizer: {
        id: organizer.id,
        name: organizer.name,
        username: organizer.username,
        businessName: organizer.organizerVerification?.businessName || null,
        email: organizer.organizerVerification?.applicantEmail || null,
        phone: organizer.organizerVerification?.phone || null,
      },
      events: [],
      totals: {
        grossSales: '0.00',
        platformFees: '0.00',
        netSales: '0.00',
        refundsAmount: '0.00',
        netPayableBalance: '0.00',
      },
    };
  }

  const fromFilter = from ? Prisma.sql`AND p.paid_at >= ${new Date(from)}` : Prisma.empty;
  const toFilter = to ? Prisma.sql`AND p.paid_at <= ${new Date(to)}` : Prisma.empty;

  const perEventStats = await db.$queryRaw`
    SELECT 
      e.id AS "eventId",
      COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'SUCCESS'), 0)::numeric(12,2) AS "grossSales",
      COALESCE(SUM(p.platform_fee) FILTER (WHERE p.status = 'SUCCESS'), 0)::numeric(12,2) AS "platformFees",
      COALESCE(SUM(p.organizer_amount) FILTER (WHERE p.status = 'SUCCESS'), 0)::numeric(12,2) AS "netSales",
      COALESCE(SUM(r.amount) FILTER (WHERE r.status = 'PROCESSED'), 0)::numeric(12,2) AS "refundsAmount",
      COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'SUCCESS')::int AS "successfulPaymentsCount"
    FROM events e
    JOIN ticket_types tt ON tt.event_id = e.id
    JOIN orders o ON o.ticket_type_id = tt.id
    LEFT JOIN payments p ON p.order_id = o.id
    LEFT JOIN refunds r ON r.order_id = o.id
    WHERE e.id IN (${Prisma.join(eventIds)})
      ${fromFilter}
      ${toFilter}
    GROUP BY e.id
  `;

  const perEventMap = new Map();
  for (const s of perEventStats) {
    perEventMap.set(s.eventId, s);
  }

  let totalGross = new Prisma.Decimal(0);
  let totalFees = new Prisma.Decimal(0);
  let totalNet = new Prisma.Decimal(0);
  let totalRefunds = new Prisma.Decimal(0);

  const eventLedgers = events.map((ev) => {
    const stats = perEventMap.get(ev.id) || {
      grossSales: '0.00',
      platformFees: '0.00',
      netSales: '0.00',
      refundsAmount: '0.00',
      successfulPaymentsCount: 0,
    };

    const gross = new Prisma.Decimal(stats.grossSales);
    const fees = new Prisma.Decimal(stats.platformFees);
    const net = new Prisma.Decimal(stats.netSales);
    const refunded = new Prisma.Decimal(stats.refundsAmount);
    const payable = net.sub(refunded);

    totalGross = totalGross.add(gross);
    totalFees = totalFees.add(fees);
    totalNet = totalNet.add(net);
    totalRefunds = totalRefunds.add(refunded);

    return {
      id: ev.id,
      title: ev.title,
      status: ev.status,
      startAt: ev.startAt,
      endAt: ev.endAt,
      isSettlementEligible: ev.status === 'COMPLETED',
      successfulPaymentsCount: stats.successfulPaymentsCount,
      grossSales: gross.toFixed(2),
      platformFees: fees.toFixed(2),
      netSales: net.toFixed(2),
      refundsAmount: refunded.toFixed(2),
      payableBalance: payable.isNegative() ? '0.00' : payable.toFixed(2),
      ticketTypes: ev.ticketTypes.map((tt) => ({
        id: tt.id,
        name: tt.name,
        price: new Prisma.Decimal(tt.price).toFixed(2),
        quantity: tt.quantity,
        soldQuantity: tt.soldQuantity,
      })),
    };
  });

  const totalPayable = totalNet.sub(totalRefunds);

  return {
    organizer: {
      id: organizer.id,
      name: organizer.name,
      username: organizer.username,
      businessName: organizer.organizerVerification?.businessName || null,
      email: organizer.organizerVerification?.applicantEmail || null,
      phone: organizer.organizerVerification?.phone || null,
    },
    events: eventLedgers,
    totals: {
      grossSales: totalGross.toFixed(2),
      platformFees: totalFees.toFixed(2),
      netSales: totalNet.toFixed(2),
      refundsAmount: totalRefunds.toFixed(2),
      netPayableBalance: totalPayable.isNegative() ? '0.00' : totalPayable.toFixed(2),
    },
  };
}

/**
 * Retrieves platform fee configuration, collections total, and adjustment history.
 *
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function getPlatformFeeConfig(db = prisma) {
  const [activeSetting, historyRecords, feeAggregate] = await Promise.all([
    db.platformSettings.findFirst({
      orderBy: { createdAt: 'desc' },
    }),
    db.platformFeeHistory.findMany({
      take: 50,
      orderBy: { effectiveFrom: 'desc' },
      include: {
        changer: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
      },
    }),
    db.payment.aggregate({
      where: { status: 'SUCCESS' },
      _sum: { platformFee: true },
    }),
  ]);

  const currentRate = activeSetting?.platformFeePercent
    ? new Prisma.Decimal(activeSetting.platformFeePercent).toFixed(2)
    : '5.00';

  const totalCollected = feeAggregate._sum.platformFee
    ? new Prisma.Decimal(feeAggregate._sum.platformFee).toFixed(2)
    : '0.00';

  const history = historyRecords.map((item) => ({
    id: item.id,
    feePercent: new Prisma.Decimal(item.platformFeePercent).toFixed(2),
    effectiveFrom: item.effectiveFrom,
    reason: item.reason || null,
    changedBy: item.changer
      ? {
          id: item.changer.id,
          name: item.changer.name,
          username: item.changer.username,
        }
      : null,
    createdAt: item.createdAt,
  }));

  return {
    currentRate,
    totalCollected,
    history,
  };
}

/**
 * Updates platform fee percentage and appends historical audit record within a transaction.
 *
 * @param {object} params
 * @param {number|string|import('@prisma/client').Prisma.Decimal} params.feePercent
 * @param {string} [params.changedBy]
 * @param {string} [params.reason]
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @returns {Promise<object>}
 */
export async function updatePlatformFee({ feePercent, changedBy, reason }, tx) {
  const decimalFee = new Prisma.Decimal(feePercent);

  // 1. Get or create platform settings row
  const currentSetting = await tx.platformSettings.findFirst({
    orderBy: { createdAt: 'desc' },
  });

  let updatedSetting;
  if (currentSetting) {
    updatedSetting = await tx.platformSettings.update({
      where: { id: currentSetting.id },
      data: { platformFeePercent: decimalFee },
    });
  } else {
    updatedSetting = await tx.platformSettings.create({
      data: { platformFeePercent: decimalFee },
    });
  }

  // 2. Append history record
  const historyRecord = await tx.platformFeeHistory.create({
    data: {
      platformFeePercent: decimalFee,
      effectiveFrom: new Date(),
      changedBy: changedBy || null,
      reason: reason || null,
    },
    include: {
      changer: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });

  return {
    setting: updatedSetting,
    history: historyRecord,
  };
}

/**
 * Standard relational projection for administrative payout surveillance.
 */
const ADMIN_PAYOUT_INCLUDE = {
  organizer: {
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      organizerVerification: {
        select: {
          businessName: true,
          applicantEmail: true,
          phone: true,
        },
      },
    },
  },
};

/**
 * Lists all platform organizer payouts with optional filtering and pagination (Read-Only).
 *
 * @param {object} params
 * @param {string} [params.status]
 * @param {string} [params.organizerId]
 * @param {string} [params.from]
 * @param {string} [params.to]
 * @param {string} [params.search]
 * @param {number} [params.page=1]
 * @param {number} [params.limit=20]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ payouts: Array<object>, total: number, page: number, limit: number }>}
 */
export async function listAllPlatformPayouts(
  { status, organizerId, from, to, search, page = 1, limit = 20 } = {},
  db = prisma
) {
  const where = {};

  if (status) {
    where.status = status;
  }

  if (organizerId) {
    where.organizerId = organizerId;
  }

  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to);
  }

  if (search) {
    where.OR = [
      { payoutReference: { contains: search, mode: 'insensitive' } },
      { bankName: { contains: search, mode: 'insensitive' } },
      { accountNumber: { contains: search, mode: 'insensitive' } },
      { accountName: { contains: search, mode: 'insensitive' } },
      { organizer: { name: { contains: search, mode: 'insensitive' } } },
      { organizer: { username: { contains: search, mode: 'insensitive' } } },
      { organizer: { organizerVerification: { businessName: { contains: search, mode: 'insensitive' } } } },
    ];
  }

  const offset = (page - 1) * limit;

  const [total, payouts] = await Promise.all([
    db.payout.count({ where }),
    db.payout.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
      include: ADMIN_PAYOUT_INCLUDE,
    }),
  ]);

  return { payouts, total, page, limit };
}

/**
 * Retrieves detailed entity projection for a single platform payout by UUID or reference.
 *
 * @param {string} id UUID or payoutReference
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findPlatformPayoutById(id, db = prisma) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  const where = isUuid ? { OR: [{ id }, { payoutReference: id }] } : { payoutReference: id };

  return db.payout.findFirst({
    where,
    include: ADMIN_PAYOUT_INCLUDE,
  });
}

/**
 * Updates platform minimum withdrawal amount on the platform settings record.
 *
 * @param {import('@prisma/client').Prisma.Decimal|string|number} minPayoutAmount
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function updatePlatformMinPayout(minPayoutAmount, db = prisma) {
  const decimalMin = new Prisma.Decimal(minPayoutAmount);

  const current = await db.platformSettings.findFirst({
    orderBy: { createdAt: 'desc' },
  });

  if (current) {
    return db.platformSettings.update({
      where: { id: current.id },
      data: { minPayoutAmount: decimalMin },
    });
  }

  return db.platformSettings.create({
    data: { minPayoutAmount: decimalMin },
  });
}

export const adminRepository = {
  getPlatformOverview,
  listTransactions,
  findTransactionById,
  getOrganizerSettlementsOverview,
  getOrganizerSettlementDetail,
  getPlatformFeeConfig,
  updatePlatformFee,
  listAllPlatformPayouts,
  findPlatformPayoutById,
  updatePlatformMinPayout,
};

export default adminRepository;

