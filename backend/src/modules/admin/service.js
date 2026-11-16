import { Prisma } from '@prisma/client';
import { withTransaction } from '../../database/client.js';
import { NotFoundError, ValidationError } from '../../utils/errors.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';
import * as adminRepository from './repository.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';

/**
 * Normalizes decimal, number, or string values to an exact 2-decimal string format.
 *
 * @param {import('@prisma/client').Prisma.Decimal|string|number|null|undefined} val
 * @returns {string}
 */
export function formatDecimal(val) {
  if (val === null || val === undefined) return '0.00';
  if (val instanceof Prisma.Decimal) return val.toFixed(2);
  try {
    return new Prisma.Decimal(val).toFixed(2);
  } catch {
    return '0.00';
  }
}

/**
 * Retrieves aggregate platform-wide business metrics for executive governance.
 *
 * @returns {Promise<object>} Platform metrics summary
 */
export async function getDashboardOverview() {
  const overview = await adminRepository.getPlatformOverview();

  // Aggregate user counts by role
  const usersByRole = (overview.usersByRole || []).reduce((acc, curr) => {
    acc[curr.role] = curr._count.id;
    return acc;
  }, {});

  // Aggregate event counts by status
  const eventsByStatus = (overview.eventsByStatus || []).reduce((acc, curr) => {
    acc[curr.status] = curr._count.id;
    return acc;
  }, {});

  const grossMerchandiseValue = formatDecimal(overview.successfulPayments._sum.amount);
  const platformFeesCollected = formatDecimal(overview.successfulPayments._sum.platformFee);
  const netOrganizerRevenue = formatDecimal(overview.successfulPayments._sum.organizerAmount);
  const totalRefundedAmount = formatDecimal(overview.refundedPayments._sum.amount);

  return {
    users: {
      total: overview.totalUsers,
      byRole: {
        USER: usersByRole.USER || 0,
        ORGANIZER: usersByRole.ORGANIZER || 0,
        ADMIN: usersByRole.ADMIN || 0,
      },
    },
    organizers: {
      totalApproved: overview.approvedOrganizers,
      pendingApplications: overview.pendingOrganizerApplications,
    },
    events: {
      total: overview.totalEvents,
      byStatus: {
        DRAFT: eventsByStatus.DRAFT || 0,
        PUBLISHED: eventsByStatus.PUBLISHED || 0,
        CLOSED: eventsByStatus.CLOSED || 0,
        CANCELLED: eventsByStatus.CANCELLED || 0,
        COMPLETED: eventsByStatus.COMPLETED || 0,
      },
      flaggedForModeration: overview.flaggedEvents,
    },
    financials: {
      grossMerchandiseValue,
      platformFeesCollected,
      netOrganizerRevenue,
      totalRefundedAmount,
      successfulPaymentsCount: overview.successfulPayments._count.id,
      refundedPaymentsCount: overview.refundedPayments._count.id,
    },
    actionablePending: {
      pendingOrganizerApplications: overview.pendingOrganizerApplications,
      pendingRefundRequests: overview.pendingRefundRequests,
      flaggedEvents: overview.flaggedEvents,
    },
  };
}

/**
 * Retrieves a paginated list of transactions with relational projections.
 *
 * @param {object} queryParams
 * @returns {Promise<{ transactions: Array<object>, meta: object }>}
 */
export async function listTransactions(queryParams = {}) {
  const { limit, offset, page } = getPagination(queryParams.page, queryParams.limit);

  const { transactions, total } = await adminRepository.listTransactions({
    status: queryParams.status,
    startDate: queryParams.startDate,
    endDate: queryParams.endDate,
    organizerId: queryParams.organizerId,
    search: queryParams.search,
    page,
    limit,
  });

  const formattedTransactions = transactions.map((tx) => ({
    id: tx.id,
    transactionId: tx.transactionId,
    amount: formatDecimal(tx.amount),
    status: tx.status,
    paymentMethod: tx.paymentMethod || null,
    platformFee: formatDecimal(tx.platformFee),
    organizerAmount: formatDecimal(tx.organizerAmount),
    paidAt: tx.paidAt,
    createdAt: tx.createdAt,
    order: tx.order
      ? {
          id: tx.order.id,
          quantity: tx.order.quantity,
          totalAmount: formatDecimal(tx.order.totalAmount),
          status: tx.order.status,
          createdAt: tx.order.createdAt,
          user: tx.order.user || null,
          ticketType: tx.order.ticketType
            ? {
                id: tx.order.ticketType.id,
                name: tx.order.ticketType.name,
                price: formatDecimal(tx.order.ticketType.price),
                event: tx.order.ticketType.event
                  ? {
                      id: tx.order.ticketType.event.id,
                      title: tx.order.ticketType.event.title,
                      organizerId: tx.order.ticketType.event.organizerId,
                      organizer: tx.order.ticketType.event.organizer
                        ? {
                            id: tx.order.ticketType.event.organizer.id,
                            name: tx.order.ticketType.event.organizer.name,
                            username: tx.order.ticketType.event.organizer.username,
                            businessName:
                              tx.order.ticketType.event.organizer.organizerVerification?.businessName || null,
                          }
                        : null,
                    }
                  : null,
              }
            : null,
        }
      : null,
    refunds: (tx.refunds || []).map((r) => ({
      id: r.id,
      amount: formatDecimal(r.amount),
      status: r.status,
      createdAt: r.createdAt,
    })),
  }));

  const meta = buildPaginationMeta(total, page, limit);

  return { transactions: formattedTransactions, meta };
}

/**
 * Retrieves the comprehensive relational entity projection for a single transaction.
 *
 * @param {string} id UUID or transactionId
 * @returns {Promise<object>}
 */
export async function getTransactionDetail(id) {
  const transaction = await adminRepository.findTransactionById(id);
  if (!transaction) {
    throw new NotFoundError('Transaction not found');
  }

  const order = transaction.order;
  const ticketType = order?.ticketType;
  const event = ticketType?.event;
  const organizer = event?.organizer;

  return {
    id: transaction.id,
    transactionId: transaction.transactionId,
    amount: formatDecimal(transaction.amount),
    status: transaction.status,
    paymentMethod: transaction.paymentMethod || null,
    platformFee: formatDecimal(transaction.platformFee),
    organizerAmount: formatDecimal(transaction.organizerAmount),
    paidAt: transaction.paidAt,
    createdAt: transaction.createdAt,
    updatedAt: transaction.updatedAt,
    buyer: order?.user
      ? {
          id: order.user.id,
          name: order.user.name,
          username: order.user.username,
          role: order.user.role,
          email: transaction.buyerEmail || null,
          createdAt: order.user.createdAt,
        }
      : null,
    order: order
      ? {
          id: order.id,
          quantity: order.quantity,
          totalAmount: formatDecimal(order.totalAmount),
          status: order.status,
          createdAt: order.createdAt,
          expiresAt: order.expiresAt,
        }
      : null,
    event: event
      ? {
          id: event.id,
          title: event.title,
          description: event.description || null,
          venue: event.venue,
          city: event.city,
          location: [event.venue, event.city].filter(Boolean).join(', ') || event.location || null,
          policies: event.policies || null,
          startAt: event.startAt,
          endAt: event.endAt,
          status: event.status,
          organizer: organizer
            ? {
                id: organizer.id,
                name: organizer.name,
                username: organizer.username,
                businessName: organizer.organizerVerification?.businessName || null,
                email: organizer.organizerVerification?.applicantEmail || null,
              }
            : null,
        }
      : null,
    ticketType: ticketType
      ? {
          id: ticketType.id,
          name: ticketType.name,
          price: formatDecimal(ticketType.price),
        }
      : null,
    tickets: (order?.tickets || []).map((t) => ({
      id: t.id,
      ticketCode: t.ticketCode,
      status: t.status,
      checkedInAt: t.checkedInAt,
      createdAt: t.createdAt,
    })),
    refunds: (transaction.refunds || []).map((r) => ({
      id: r.id,
      amount: formatDecimal(r.amount),
      reason: r.reason,
      status: r.status,
      reviewedAt: r.reviewedAt,
      rejectionReason: r.rejectionReason || null,
      chapaRefundRef: r.chapaRefundRef || null,
      createdAt: r.createdAt,
      reviewer: r.reviewer
        ? {
            id: r.reviewer.id,
            name: r.reviewer.name,
            username: r.reviewer.username,
          }
        : null,
    })),
  };
}

/**
 * Retrieves organizer settlement overview ledger across completed events.
 *
 * @param {object} queryParams
 * @returns {Promise<{ settlements: Array<object>, meta: object }>}
 */
export async function getOrganizerSettlements(queryParams = {}) {
  const { limit, offset, page } = getPagination(queryParams.page, queryParams.limit);

  const { items, total } = await adminRepository.getOrganizerSettlementsOverview({
    from: queryParams.from,
    to: queryParams.to,
    search: queryParams.search,
    page,
    limit,
  });

  const meta = buildPaginationMeta(total, page, limit);

  return { settlements: items, meta };
}

/**
 * Retrieves event-level settlement ledger for a specific organizer.
 *
 * @param {string} organizerId
 * @param {object} queryParams
 * @returns {Promise<object>}
 */
export async function getOrganizerSettlementDetail(organizerId, queryParams = {}) {
  const details = await adminRepository.getOrganizerSettlementDetail(organizerId, {
    from: queryParams.from,
    to: queryParams.to,
  });

  if (!details) {
    throw new NotFoundError('Organizer not found');
  }

  return details;
}

/**
 * Retrieves platform fee settings, collections total, and adjustment history.
 *
 * @returns {Promise<object>}
 */
export async function getPlatformFees() {
  return adminRepository.getPlatformFeeConfig();
}

/**
 * Updates platform fee percentage atomically and appends audit record.
 *
 * @param {object} params
 * @param {number|string} params.feePercent
 * @param {string} [params.reason]
 * @param {object} params.adminUser
 * @param {object} [params.auditContext]
 * @returns {Promise<object>}
 */
export async function updatePlatformFee({ feePercent, reason, adminUser, auditContext }) {
  const numericFee = Number(feePercent);
  if (isNaN(numericFee) || numericFee < 0 || numericFee > 100) {
    throw new ValidationError('feePercent must be a valid number between 0 and 100');
  }

  return withTransaction(async (tx) => {
    // 1. Read current fee setting to capture prior value for audit
    const current = await tx.platformSettings.findFirst({
      orderBy: { createdAt: 'desc' },
    });
    const previousFeePercent = current?.platformFeePercent
      ? new Prisma.Decimal(current.platformFeePercent).toFixed(2)
      : '5.00';

    // 2. Perform setting and history record creation
    const result = await adminRepository.updatePlatformFee(
      {
        feePercent: numericFee,
        changedBy: adminUser.id,
        reason,
      },
      tx
    );

    // 3. Atomically record administrative audit log
    await auditService.log(
      {
        userId: adminUser.id,
        action: AUDIT_ACTIONS.PLATFORM_FEE_CHANGED,
        entityType: AUDIT_ENTITIES.PLATFORM_SETTINGS,
        entityId: result.setting.id,
        metadata: {
          previousFeePercent,
          newFeePercent: new Prisma.Decimal(numericFee).toFixed(2),
          reason: reason || null,
        },
        ip: auditContext?.ip,
      },
      tx
    );

    return {
      currentRate: new Prisma.Decimal(result.setting.platformFeePercent).toFixed(2),
      updatedAt: result.setting.updatedAt,
      historyEntry: {
        id: result.history.id,
        feePercent: new Prisma.Decimal(result.history.platformFeePercent).toFixed(2),
        effectiveFrom: result.history.effectiveFrom,
        reason: result.history.reason || null,
        changedBy: result.history.changer
          ? {
              id: result.history.changer.id,
              name: result.history.changer.name,
              username: result.history.changer.username,
            }
          : null,
      },
    };
  });
}

/**
 * Queries platform audit logs with filtering and pagination.
 *
 * @param {object} queryParams
 * @returns {Promise<{ logs: Array<object>, meta: object }>}
 */
export async function listAuditLogs(queryParams = {}) {
  const { limit, offset, page } = getPagination(queryParams.page, queryParams.limit);

  const { logs, total } = await auditService.listLogs({
    userId: queryParams.userId,
    action: queryParams.action,
    entityType: queryParams.entityType,
    entityId: queryParams.entityId,
    from: queryParams.from,
    to: queryParams.to,
    limit,
    offset,
  });

  const meta = buildPaginationMeta(total, page, limit);

  return { logs, meta };
}

/**
 * Retrieves a single audit log entry by UUID.
 *
 * @param {string} id UUID of audit log
 * @returns {Promise<object>}
 */
export async function getAuditLogById(id) {
  const log = await auditService.getById(id);
  if (!log) {
    throw new NotFoundError('Audit log entry not found');
  }
  return log;
}

/**
 * Formats a platform payout entity with relational organizer details for administrative monitoring.
 *
 * @param {object} payout
 * @returns {object|null}
 */
export function formatAdminPayoutResponse(payout) {
  if (!payout) return null;
  return {
    id: payout.id,
    organizerId: payout.organizerId,
    amount: formatDecimal(payout.amount),
    status: payout.status,
    bankCode: payout.bankCode || null,
    bankName: payout.bankName,
    accountNumber: payout.accountNumber,
    accountName: payout.accountName,
    payoutReference: payout.payoutReference,
    gatewayReference: payout.gatewayReference || null,
    failureReason: payout.failureReason || null,
    processedAt: payout.processedAt || null,
    createdAt: payout.createdAt,
    updatedAt: payout.updatedAt,
    organizer: payout.organizer
      ? {
          id: payout.organizer.id,
          name: payout.organizer.name,
          username: payout.organizer.username,
          email:
            payout.organizer.email ||
            payout.organizer.organizerVerification?.applicantEmail ||
            null,
          businessName:
            payout.organizer.organizerVerification?.businessName || null,
          phone: payout.organizer.organizerVerification?.phone || null,
        }
      : undefined,
  };
}

/**
 * Surveillance query listing all organizer payouts across the platform.
 * Note: Admins have read-only visibility and cannot modify or approve organizer payouts.
 *
 * @param {object} [queryParams]
 * @returns {Promise<{ payouts: Array<object>, meta: object }>}
 */
export async function listPlatformPayouts(queryParams = {}) {
  const { limit, offset, page } = getPagination(queryParams.page, queryParams.limit);

  const result = await adminRepository.listAllPlatformPayouts({
    status: queryParams.status,
    organizerId: queryParams.organizerId,
    search: queryParams.search,
    startDate: queryParams.startDate,
    endDate: queryParams.endDate,
    page,
    limit,
  });

  const payouts = result.payouts.map(formatAdminPayoutResponse);
  const meta = buildPaginationMeta(result.total, page, limit);

  return { payouts, meta };
}

/**
 * Retrieves full audit and relational details for a single payout.
 *
 * @param {string} id UUID or payoutReference
 * @returns {Promise<object>}
 */
export async function getPlatformPayoutDetail(id) {
  const payout = await adminRepository.findPlatformPayoutById(id);
  if (!payout) {
    throw new NotFoundError('Payout record not found');
  }

  return formatAdminPayoutResponse(payout);
}

/**
 * Updates platform configuration settings, such as minimum withdrawal threshold.
 *
 * @param {object} data
 * @param {string|number} data.minPayoutAmount Minimum withdrawal amount in ETB
 * @param {object} [context]
 * @param {string} [context.actorId]
 * @param {string} [context.ipAddress]
 * @returns {Promise<object>} Updated settings projection
 */
export async function updatePlatformSettings(data, { actorId, ipAddress } = {}) {
  const minPayoutAmount = new Prisma.Decimal(data.minPayoutAmount);

  if (minPayoutAmount.isNegative()) {
    throw new ValidationError('Minimum payout amount must be greater than or equal to 0');
  }

  return withTransaction(async (tx) => {
    const updated = await adminRepository.updatePlatformMinPayout(minPayoutAmount, tx);

    await auditService.record(
      {
        userId: actorId || null,
        action: AUDIT_ACTIONS.PLATFORM_SETTINGS_UPDATED,
        entityType: AUDIT_ENTITIES.PLATFORM_SETTINGS,
        entityId: updated.id,
        metadata: {
          minPayoutAmount: formatDecimal(updated.minPayoutAmount),
        },
        ipAddress,
      },
      tx
    );

    return {
      id: updated.id,
      minPayoutAmount: formatDecimal(updated.minPayoutAmount),
      updatedAt: updated.updatedAt,
    };
  });
}

export const adminService = {
  formatDecimal,
  getDashboardOverview,
  listTransactions,
  getTransactionDetail,
  getOrganizerSettlements,
  getOrganizerSettlementDetail,
  getPlatformFees,
  updatePlatformFee,
  listAuditLogs,
  getAuditLogById,
  formatAdminPayoutResponse,
  listPlatformPayouts,
  getPlatformPayoutDetail,
  updatePlatformSettings,
};

export default adminService;

