import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { withTransaction } from '../../database/client.js';
import { AppError, NotFoundError, ConflictError, ForbiddenError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';
import { VERIFICATION_STATUS, PAYOUT_STATUS } from './constants.js';
import * as organizerRepository from './repository.js';
import * as usersRepository from '../users/repository.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import { notify } from '../notifications/service.js';
import * as chapaClient from '../../integrations/chapa/client.js';

/**
 * Maps an organizer verification database record to an external response object.
 *
 * @param {object} record
 * @returns {object} Formatted response projection
 */
function formatVerificationResponse(record) {
  if (!record) return null;

  return {
    id: record.id,
    userId: record.userId,
    applicantEmail: record.applicantEmail,
    businessName: record.businessName,
    phone: record.phone || null,
    description: record.description || null,
    documentUrl: record.documentUrl || null,
    status: record.status,
    submittedAt: record.submittedAt,
    reviewedAt: record.reviewedAt || null,
    reviewedBy: record.reviewedBy || null,
    rejectionReason: record.rejectionReason || null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    user: record.user
      ? {
          id: record.user.id,
          name: record.user.name,
          username: record.user.username,
          role: record.user.role,
          createdAt: record.user.createdAt,
        }
      : undefined,
    reviewer: record.reviewer
      ? {
          id: record.reviewer.id,
          name: record.reviewer.name,
          username: record.reviewer.username,
        }
      : undefined,
  };
}

/**
 * Submits an organizer verification application or reapplies if previously rejected.
 *
 * @param {object} params
 * @param {string} params.userId Applicant user UUID
 * @param {string} params.email Verified email address from session
 * @param {string} params.userRole Current user role
 * @param {object} params.data Application form payload
 * @param {string} params.data.businessName Organization or business name
 * @param {string} [params.data.phone] Contact phone number
 * @param {string} [params.data.description] Business description
 * @param {string} [params.data.documentUrl] Supporting document URL
 * @param {object} [params.auditContext] Optional client IP and user context
 * @returns {Promise<object>} Created or updated application record
 */
export async function apply({ userId, email, userRole, data, auditContext }) {
  if (userRole !== 'USER') {
    if (userRole === 'ORGANIZER') {
      throw new ConflictError('User is already an approved organizer');
    }
    if (userRole === 'ADMIN') {
      throw new ConflictError('Administrators cannot apply for organizer status');
    }
    throw new ConflictError('Only users with the USER role can apply for organizer status');
  }

  const existing = await organizerRepository.findByUserId(userId);

  let application;
  let isReapply = false;

  if (existing) {
    if (existing.status === VERIFICATION_STATUS.PENDING) {
      throw new ConflictError('An organizer verification application is already pending review');
    }
    if (existing.status === VERIFICATION_STATUS.APPROVED) {
      throw new ConflictError('User is already an approved organizer');
    }
    if (existing.status === VERIFICATION_STATUS.REJECTED) {
      isReapply = true;
      application = await organizerRepository.updateByUserId(userId, {
        status: VERIFICATION_STATUS.PENDING,
        applicantEmail: email,
        businessName: data.businessName,
        phone: data.phone || null,
        description: data.description || null,
        documentUrl: data.documentUrl || null,
        submittedAt: new Date(),
        reviewedAt: null,
        reviewedBy: null,
        rejectionReason: null,
      });
    }
  } else {
    application = await organizerRepository.create({
      userId,
      applicantEmail: email,
      businessName: data.businessName,
      phone: data.phone || null,
      description: data.description || null,
      documentUrl: data.documentUrl || null,
    });
  }

  await auditService.log({
    userId,
    action: AUDIT_ACTIONS.ORGANIZER_APPLIED,
    entityType: AUDIT_ENTITIES.ORGANIZER_VERIFICATION,
    entityId: application.id,
    metadata: {
      businessName: application.businessName,
      status: VERIFICATION_STATUS.PENDING,
      isReapply,
    },
    ip: auditContext?.ip,
  });

  let applicantName = 'Applicant';
  try {
    const user = await usersRepository.findById(userId);
    if (user?.name) {
      applicantName = user.name;
    }
  } catch (_) {
    // Non-blocking fallback
  }

  await notify.organizerApplicationReceivedAdmin({
    applicantName,
    applicantEmail: email,
    businessName: data.businessName,
    applicationId: application.id,
    submittedAt: application.submittedAt?.toISOString(),
    reviewUrl: `${env.FRONTEND_URL}/admin/organizers/${application.id}`,
  });

  return formatVerificationResponse(application);
}

/**
 * Retrieves the authenticated user's own organizer verification application.
 *
 * @param {string} userId User UUID
 * @returns {Promise<object>}
 */
export async function getOwnApplication(userId) {
  const application = await organizerRepository.findByUserId(userId);
  if (!application) {
    throw new NotFoundError('No organizer verification application found');
  }
  return formatVerificationResponse(application);
}

/**
 * Lists organizer verification applications with optional status filter and pagination.
 *
 * @param {object} [query={}]
 * @param {string} [query.status]
 * @param {number|string} [query.page=1]
 * @param {number|string} [query.limit=20]
 * @returns {Promise<{ applications: Array<object>, meta: object }>}
 */
export async function listApplications(query = {}) {
  const { page, limit, offset } = getPagination(query);

  const { applications, total } = await organizerRepository.list({
    status: query.status,
    limit,
    offset,
  });

  return {
    applications: applications.map(formatVerificationResponse),
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Retrieves a single organizer verification application by ID for administrative inspection.
 *
 * @param {string} id Application UUID
 * @returns {Promise<object>}
 */
export async function getApplicationById(id) {
  const application = await organizerRepository.findById(id);
  if (!application) {
    throw new NotFoundError('Organizer verification application not found');
  }
  return formatVerificationResponse(application);
}

/**
 * Approves a pending organizer verification application.
 * Promotes the applicant to ORGANIZER role and records audit log within a single transaction.
 *
 * @param {string} id Application UUID
 * @param {string} adminId Reviewer admin user UUID
 * @param {object} [auditContext] Client IP and request context
 * @returns {Promise<object>}
 */
export async function approveApplication(id, adminId, auditContext) {
  const existing = await organizerRepository.findById(id);
  if (!existing) {
    throw new NotFoundError('Organizer verification application not found');
  }

  if (existing.status !== VERIFICATION_STATUS.PENDING) {
    throw new ConflictError(`Cannot approve application with status '${existing.status}'`);
  }

  const updatedApplication = await withTransaction(async (tx) => {
    const updateResult = await organizerRepository.atomicUpdateStatus(
      {
        id,
        expectedStatus: VERIFICATION_STATUS.PENDING,
        data: {
          status: VERIFICATION_STATUS.APPROVED,
          reviewedBy: adminId,
          reviewedAt: new Date(),
        },
      },
      tx
    );

    if (updateResult.count === 0) {
      throw new ConflictError('Application has already been reviewed or status has changed');
    }

    await usersRepository.updateRole(existing.userId, 'ORGANIZER', tx);

    await auditService.log(
      {
        userId: adminId,
        action: AUDIT_ACTIONS.ORGANIZER_APPROVED,
        entityType: AUDIT_ENTITIES.ORGANIZER_VERIFICATION,
        entityId: id,
        metadata: {
          before: { status: VERIFICATION_STATUS.PENDING },
          after: {
            status: VERIFICATION_STATUS.APPROVED,
            reviewedBy: adminId,
            promotedUserId: existing.userId,
          },
        },
        ip: auditContext?.ip,
      },
      tx
    );

    return organizerRepository.findById(id, tx);
  });

  await notify.organizerApproved({
    to: existing.applicantEmail,
    userId: existing.userId,
    userName: existing.user?.name || 'Organizer',
    dashboardUrl: `${env.FRONTEND_URL}/organizer/dashboard`,
  });

  return formatVerificationResponse(updatedApplication);
}

/**
 * Rejects a pending organizer verification application with an official moderation reason.
 *
 * @param {string} id Application UUID
 * @param {string} adminId Reviewer admin user UUID
 * @param {string} rejectionReason Reason for rejection
 * @param {object} [auditContext] Client IP and request context
 * @returns {Promise<object>}
 */
export async function rejectApplication(id, adminId, rejectionReason, auditContext) {
  const existing = await organizerRepository.findById(id);
  if (!existing) {
    throw new NotFoundError('Organizer verification application not found');
  }

  if (existing.status !== VERIFICATION_STATUS.PENDING) {
    throw new ConflictError(`Cannot reject application with status '${existing.status}'`);
  }

  const updatedApplication = await withTransaction(async (tx) => {
    const updateResult = await organizerRepository.atomicUpdateStatus(
      {
        id,
        expectedStatus: VERIFICATION_STATUS.PENDING,
        data: {
          status: VERIFICATION_STATUS.REJECTED,
          reviewedBy: adminId,
          reviewedAt: new Date(),
          rejectionReason,
        },
      },
      tx
    );

    if (updateResult.count === 0) {
      throw new ConflictError('Application has already been reviewed or status has changed');
    }

    await auditService.log(
      {
        userId: adminId,
        action: AUDIT_ACTIONS.ORGANIZER_REJECTED,
        entityType: AUDIT_ENTITIES.ORGANIZER_VERIFICATION,
        entityId: id,
        metadata: {
          before: { status: VERIFICATION_STATUS.PENDING },
          after: {
            status: VERIFICATION_STATUS.REJECTED,
            reviewedBy: adminId,
            rejectionReason,
          },
        },
        ip: auditContext?.ip,
      },
      tx
    );

    return organizerRepository.findById(id, tx);
  });

  await notify.organizerRejected({
    to: existing.applicantEmail,
    userId: existing.userId,
    userName: existing.user?.name || 'User',
    reason: rejectionReason,
    supportUrl: `${env.FRONTEND_URL}/support`,
  });

  return formatVerificationResponse(updatedApplication);
}

/**
 * Normalizes decimal and numeric values to a uniform 2-decimal string.
 *
 * @param {import('@prisma/client').Prisma.Decimal|string|number|null|undefined} val
 * @returns {string} Formatted decimal string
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
 * Sanitizes CSV cell content to protect against formula injection and invalid quoting.
 *
 * @param {any} val Raw cell value
 * @returns {string} Quoted, escaped, and injection-neutralized CSV cell
 */
export function sanitizeCsvCell(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val);

  // Neutralize CSV formula execution characters (=, +, -, @, tabs, carriage returns)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Escape inner double quotes by doubling them according to RFC 4180
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Retrieves aggregate business metrics across all events owned by an organizer.
 *
 * @param {object} callerUser Authenticated user payload
 * @returns {Promise<object>} Dashboard metrics
 */
export async function getOrganizerDashboard(callerUser) {
  if (callerUser.role !== 'ORGANIZER' && callerUser.role !== 'ADMIN') {
    throw new ForbiddenError('Only organizers and administrators can view organizer dashboards');
  }

  const overview = await organizerRepository.getOrganizerOverview(callerUser.id);

  const grossRevenue = formatDecimal(overview.successfulPayments._sum.amount);
  const platformFees = formatDecimal(overview.successfulPayments._sum.platformFee);
  const netRevenue = formatDecimal(overview.successfulPayments._sum.organizerAmount);
  const refundedAmount = formatDecimal(overview.refundedPayments._sum.amount);

  const eventsByStatus = (overview.eventsByStatus || []).reduce((acc, curr) => {
    acc[curr.status] = curr._count.id;
    return acc;
  }, {});

  return {
    totalEvents: overview.totalEvents,
    upcomingEventsCount: overview.upcomingEvents,
    eventsByStatus,
    totalTicketsSold: overview.ticketsSold,
    financials: {
      grossRevenue,
      platformFees,
      netRevenue,
      refundedAmount,
      successfulPaymentsCount: overview.successfulPayments._count.id,
      refundedPaymentsCount: overview.refundedPayments._count.id,
      totalRefundsCount: overview.refundsCount,
    },
  };
}

/**
 * Retrieves sales performance, financial aggregates, and ticket tier breakdowns for a specific event.
 *
 * @param {string} eventId Event UUID
 * @param {object} callerUser Authenticated user payload
 * @param {object} [queryParams={}] Query boundaries (from, to)
 * @returns {Promise<object>} Sales breakdown
 */
export async function getEventSales(eventId, callerUser, queryParams = {}) {
  const event = await organizerRepository.findEventById(eventId);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin = callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to view sales reports for this event');
  }

  const summary = await organizerRepository.getEventSalesSummary(eventId, {
    from: queryParams.from,
    to: queryParams.to,
  });

  const grossRevenue = formatDecimal(summary.successfulPayments._sum.amount);
  const platformFees = formatDecimal(summary.successfulPayments._sum.platformFee);
  const netRevenue = formatDecimal(summary.successfulPayments._sum.organizerAmount);
  const refundedAmount = formatDecimal(summary.refundedPayments._sum.amount);

  const ticketTiers = (summary.ticketTiers || []).map((tier) => {
    const priceStr = formatDecimal(tier.price);
    const capacity = tier.quantity;
    const sold = tier.soldQuantity;
    const remaining = Math.max(0, capacity - sold);

    return {
      id: tier.id,
      name: tier.name,
      price: priceStr,
      capacity,
      soldQuantity: sold,
      remainingQuantity: remaining,
    };
  });

  let totalRefundsCount = 0;
  let totalRefundsSum = new Prisma.Decimal(0);

  const refundsBreakdown = (summary.refundsByStatus || []).map((r) => {
    totalRefundsCount += r._count.id;
    if (r._sum.amount) {
      totalRefundsSum = totalRefundsSum.add(new Prisma.Decimal(r._sum.amount));
    }
    return {
      status: r.status,
      count: r._count.id,
      amount: formatDecimal(r._sum.amount),
    };
  });

  return {
    event: {
      id: event.id,
      title: event.title,
      status: event.status,
      startAt: event.startAt,
      endAt: event.endAt,
    },
    revenue: {
      grossRevenue,
      platformFees,
      netRevenue,
      refundedAmount,
      successfulPaymentsCount: summary.successfulPayments._count.id,
      refundedPaymentsCount: summary.refundedPayments._count.id,
    },
    ticketTiers,
    refunds: {
      totalCount: totalRefundsCount,
      totalAmount: totalRefundsSum.toFixed(2),
      breakdown: refundsBreakdown,
    },
    timeFilter: {
      from: queryParams.from || null,
      to: queryParams.to || null,
    },
  };
}

/**
 * Retrieves paginated attendee records with status and ticket details for an event.
 *
 * @param {string} eventId Event UUID
 * @param {object} callerUser Authenticated user payload
 * @param {object} [queryParams={}] Filters and pagination options
 * @returns {Promise<{ attendees: Array<object>, meta: object }>}
 */
export async function getEventAttendees(eventId, callerUser, queryParams = {}) {
  const event = await organizerRepository.findEventById(eventId);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin = callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to view attendee lists for this event');
  }

  const { page, limit, offset, take } = getPagination(queryParams, {
    defaultLimit: 20,
    maxLimit: 100,
  });

  const result = await organizerRepository.getEventAttendees(eventId, {
    search: queryParams.search,
    ticketTypeId: queryParams.ticketTypeId,
    status: queryParams.status,
    checkedIn: queryParams.checkedIn,
    skip: offset,
    take,
  });

  const attendees = result.tickets.map((ticket) => ({
    ticketId: ticket.id,
    ticketCode: ticket.ticketCode,
    status: ticket.status,
    checkedIn: Boolean(ticket.checkedInAt),
    checkedInAt: ticket.checkedInAt,
    purchasedAt: ticket.createdAt,
    attendee: ticket.order?.user
      ? {
          id: ticket.order.user.id,
          name: ticket.order.user.name,
          username: ticket.order.user.username,
          email: ticket.order.user.email || null,
        }
      : null,
    ticketTier: ticket.order?.ticketType
      ? {
          id: ticket.order.ticketType.id,
          name: ticket.order.ticketType.name,
          price: formatDecimal(ticket.order.ticketType.price),
        }
      : null,
    orderId: ticket.order?.id || null,
  }));

  return {
    attendees,
    meta: buildPaginationMeta(result.total, page, limit),
  };
}

/**
 * Streams attendee records as an RFC 4180 compliant CSV document with memory-bounded chunking.
 *
 * @param {import('express').Response} res Express response object
 * @param {string} eventId Event UUID
 * @param {object} callerUser Authenticated user payload
 * @param {object} [queryParams={}] Search and status filters
 * @returns {Promise<void>}
 */
export async function streamAttendeesCsv(res, eventId, callerUser, queryParams = {}) {
  const event = await organizerRepository.findEventById(eventId);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin = callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to export attendee data for this event');
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `attendees-${eventId}-${timestamp}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Transfer-Encoding', 'chunked');

  // Prefix UTF-8 Byte Order Mark for compatibility with spreadsheet software
  res.write('\uFEFF');

  const headers = [
    'Ticket ID',
    'Ticket Code',
    'Status',
    'Checked In',
    'Checked In At',
    'Attendee Name',
    'Attendee Email',
    'Ticket Tier',
    'Price',
    'Order ID',
    'Purchased At',
  ];
  res.write(headers.map(sanitizeCsvCell).join(',') + '\r\n');

  let cursor = null;
  let hasMore = true;
  const batchSize = 500;

  while (hasMore) {
    const { items, nextCursor, hasMore: more } =
      await organizerRepository.streamEventAttendeesBatch({
        eventId,
        cursor,
        take: batchSize,
        filters: queryParams,
      });

    for (const ticket of items) {
      const isCheckedIn = ticket.checkedInAt ? 'YES' : 'NO';
      const checkedInAt = ticket.checkedInAt ? new Date(ticket.checkedInAt).toISOString() : '';
      const purchasedAt = ticket.createdAt ? new Date(ticket.createdAt).toISOString() : '';
      const attendeeName = ticket.order?.user?.name || '';
      const attendeeEmail = ticket.order?.user?.email || '';
      const ticketTierName = ticket.order?.ticketType?.name || '';
      const ticketPrice = formatDecimal(ticket.order?.ticketType?.price);
      const orderId = ticket.order?.id || '';

      const row = [
        sanitizeCsvCell(ticket.id),
        sanitizeCsvCell(ticket.ticketCode),
        sanitizeCsvCell(ticket.status),
        sanitizeCsvCell(isCheckedIn),
        sanitizeCsvCell(checkedInAt),
        sanitizeCsvCell(attendeeName),
        sanitizeCsvCell(attendeeEmail),
        sanitizeCsvCell(ticketTierName),
        sanitizeCsvCell(ticketPrice),
        sanitizeCsvCell(orderId),
        sanitizeCsvCell(purchasedAt),
      ].join(',');

      res.write(row + '\r\n');
    }

    cursor = nextCursor;
    hasMore = more && Boolean(cursor);
  }

  res.end();
}

/**
 * Retrieves analytics metrics including check-in rates, capacity utilization, and daily sales trends.
 *
 * @param {string} eventId Event UUID
 * @param {object} callerUser Authenticated user payload
 * @param {object} [queryParams={}] Time boundaries
 * @returns {Promise<object>} Event analytics
 */
export async function getEventAnalytics(eventId, callerUser, queryParams = {}) {
  const event = await organizerRepository.findEventById(eventId);
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  const isOwnerOrAdmin = callerUser.id === event.organizerId || callerUser.role === 'ADMIN';
  if (!isOwnerOrAdmin) {
    throw new ForbiddenError('You do not have permission to view analytics for this event');
  }

  const data = await organizerRepository.getEventAnalyticsData(eventId, {
    from: queryParams.from,
    to: queryParams.to,
  });

  const validTickets = data.checkInStats.validTickets || 0;
  const checkedInTickets = data.checkInStats.checkedInTickets || 0;
  const checkInRate =
    validTickets > 0 ? Number(((checkedInTickets / validTickets) * 100).toFixed(2)) : 0;

  const totalCapacity = data.capacityStats.totalCapacity || 0;
  const totalSold = data.capacityStats.totalSoldQuantity || 0;
  const sellThroughRate =
    totalCapacity > 0 ? Number(((totalSold / totalCapacity) * 100).toFixed(2)) : 0;

  const ordersSummary = (data.ordersCountByStatus || []).reduce((acc, curr) => {
    acc[curr.status] = curr._count.id;
    return acc;
  }, {});

  const dailySales = (data.salesTrend || []).map((bucket) => ({
    date: bucket.date ? new Date(bucket.date).toISOString().split('T')[0] : null,
    ticketsSold: Number(bucket.ticketsSold || 0),
    grossRevenue: formatDecimal(bucket.grossRevenue),
    platformFees: formatDecimal(bucket.platformFee),
    netRevenue: formatDecimal(bucket.netRevenue),
  }));

  return {
    event: {
      id: event.id,
      title: event.title,
      status: event.status,
    },
    checkInStats: {
      totalTickets: data.checkInStats.totalTickets,
      validTickets,
      checkedInTickets,
      cancelledTickets: data.checkInStats.cancelledTickets,
      checkInRatePercentage: checkInRate,
    },
    capacityStats: {
      totalCapacity,
      totalSoldQuantity: totalSold,
      sellThroughRatePercentage: sellThroughRate,
    },
    ordersSummary,
    dailySales,
  };
}

/**
 * Maps a payout record to an external API projection.
 *
 * @param {object} payout
 * @returns {object|null}
 */
export function formatPayoutResponse(payout) {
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
          email: payout.organizer.email || payout.organizer.organizerVerification?.applicantEmail || null,
          businessName: payout.organizer.organizerVerification?.businessName || null,
        }
      : undefined,
  };
}

/**
 * Retrieves the live available withdrawal capacity and minimum limits for an organizer.
 *
 * @param {string} organizerId Organizer user UUID
 * @returns {Promise<object>} Balance metrics
 */
export async function getPayoutBalance(organizerId) {
  const balanceInfo = await organizerRepository.getOrganizerPayoutBalance(organizerId);

  return {
    completedNetSales: formatDecimal(balanceInfo.completedNetSales),
    refundsDeducted: formatDecimal(balanceInfo.refundsDeducted),
    totalPayoutsDeducted: formatDecimal(balanceInfo.totalPayoutsDeducted),
    availableBalance: formatDecimal(balanceInfo.availableBalance),
    minPayoutAmount: formatDecimal(balanceInfo.minPayoutAmount),
    activePayoutsCount: balanceInfo.activePayoutsCount,
    canWithdraw:
      balanceInfo.availableBalance.gte(balanceInfo.minPayoutAmount) &&
      balanceInfo.availableBalance.gt(0),
  };
}

/**
 * Executes self-service payout ordering using a 3-phase execution model.
 *
 * @param {string} organizerId Organizer user UUID
 * @param {object} data Validated payout submission data
 * @param {object} [context] Request telemetry
 * @param {string} [context.ipAddress]
 * @param {string} [context.userAgent]
 * @returns {Promise<object>} Created or updated payout projection
 */
export async function orderPayout(organizerId, data, { ipAddress } = {}) {
  // Phase 1: Transactional balance check and reservation
  const reservation = await withTransaction(async (tx) => {
    // Acquire exclusive row lock to serialize concurrent withdrawals
    await organizerRepository.lockOrganizerForPayout(organizerId, tx);

    const balanceInfo = await organizerRepository.getOrganizerPayoutBalance(organizerId, tx);
    const amountDecimal = new Prisma.Decimal(data.amount);

    if (amountDecimal.lt(balanceInfo.minPayoutAmount)) {
      throw new AppError(
        400,
        'MINIMUM_WITHDRAWAL_REQUIRED',
        `Withdrawal amount must be at least ETB ${formatDecimal(balanceInfo.minPayoutAmount)}`
      );
    }

    if (amountDecimal.gt(balanceInfo.availableBalance)) {
      throw new ConflictError(
        `Insufficient available payout balance. Available: ETB ${formatDecimal(balanceInfo.availableBalance)}, requested: ETB ${formatDecimal(amountDecimal)}`,
        'INSUFFICIENT_FUNDS'
      );
    }

    // Generate unique internal payout reference
    const timestampStr = new Date().toISOString().replace(/\D/g, '').slice(0, 8);
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    const payoutReference = `PO-${timestampStr}-${randomHex}`;

    // Create payout record with PROCESSING status to reserve funds immediately
    const payout = await organizerRepository.createPayout(
      {
        organizerId,
        amount: amountDecimal,
        status: PAYOUT_STATUS.PROCESSING,
        bankCode: data.bankCode || data.bankSlug || null,
        bankName: data.bankName,
        accountNumber: data.accountNumber,
        accountName: data.accountName,
        payoutReference,
      },
      tx
    );

    await auditService.record(
      {
        userId: organizerId,
        action: AUDIT_ACTIONS.ORGANIZER_PAYOUT_ORDERED,
        entityType: AUDIT_ENTITIES.PAYOUT,
        entityId: payout.id,
        metadata: {
          amount: formatDecimal(payout.amount),
          payoutReference: payout.payoutReference,
          bankName: payout.bankName,
          accountNumber: payout.accountNumber,
        },
        ipAddress,
      },
      tx
    );

    return payout;
  });

  // Fetch organizer contact details for email notification
  const organizer = await usersRepository.findById(organizerId);
  const organizerEmail = organizer?.email || organizer?.organizerVerification?.applicantEmail;
  const organizerName = organizer?.name || organizer?.username || 'Organizer';

  // Phase 2: Gateway transfer dispatch (outside DB transaction)
  let gatewayResult;
  try {
    gatewayResult = await chapaClient.transferToBank({
      amount: formatDecimal(reservation.amount),
      currency: 'ETB',
      accountName: reservation.accountName,
      accountNumber: reservation.accountNumber,
      bankCode: reservation.bankCode,
      bankSlug: data.bankSlug || reservation.bankCode,
      bankName: reservation.bankName,
      reference: reservation.payoutReference,
      reason: 'Organizer settlement payout disbursement',
      meta: {
        organizerId: reservation.organizerId,
        payoutId: reservation.id,
      },
    });
  } catch (error) {
    logger.warn(
      { error: error.message, payoutReference: reservation.payoutReference },
      'Payment gateway transfer dispatch rejected or failed'
    );
    gatewayResult = {
      status: 'failed',
      failureReason: error.message || 'Payment gateway connection error',
      gatewayReference: null,
    };
  }

  // Phase 3: Finalize payout outcome and notify
  if (gatewayResult.status === 'success') {
    const completed = await organizerRepository.updatePayout(reservation.id, {
      status: PAYOUT_STATUS.COMPLETED,
      gatewayReference: gatewayResult.gatewayReference || null,
      processedAt: new Date(),
    });

    await auditService.record({
      userId: organizerId,
      action: AUDIT_ACTIONS.ORGANIZER_PAYOUT_COMPLETED,
      entityType: AUDIT_ENTITIES.PAYOUT,
      entityId: completed.id,
      metadata: {
        amount: formatDecimal(completed.amount),
        payoutReference: completed.payoutReference,
        gatewayReference: completed.gatewayReference,
      },
      ipAddress,
    });

    if (organizerEmail) {
      notify
        .organizerPayout({
          to: organizerEmail,
          userId: organizerId,
          payoutId: completed.id,
          organizerName,
          amount: formatDecimal(completed.amount),
          currency: 'ETB',
          payoutReference: completed.payoutReference,
          status: PAYOUT_STATUS.COMPLETED,
          bankName: completed.bankName,
          accountNumber: completed.accountNumber,
          accountName: completed.accountName,
          processedAt: completed.processedAt,
        })
        .catch((err) => logger.warn({ err }, 'Failed to enqueue completed payout notification'));
    }

    return formatPayoutResponse(completed);
  }

  if (gatewayResult.status === 'failed') {
    const failed = await organizerRepository.updatePayout(reservation.id, {
      status: PAYOUT_STATUS.FAILED,
      failureReason: gatewayResult.failureReason || 'Disbursement rejected by payment gateway',
    });

    await auditService.record({
      userId: organizerId,
      action: AUDIT_ACTIONS.ORGANIZER_PAYOUT_FAILED,
      entityType: AUDIT_ENTITIES.PAYOUT,
      entityId: failed.id,
      metadata: {
        amount: formatDecimal(failed.amount),
        payoutReference: failed.payoutReference,
        failureReason: failed.failureReason,
      },
      ipAddress,
    });

    if (organizerEmail) {
      notify
        .organizerPayout({
          to: organizerEmail,
          userId: organizerId,
          payoutId: failed.id,
          organizerName,
          amount: formatDecimal(failed.amount),
          currency: 'ETB',
          payoutReference: failed.payoutReference,
          status: PAYOUT_STATUS.FAILED,
          bankName: failed.bankName,
          accountNumber: failed.accountNumber,
          accountName: failed.accountName,
          failureReason: failed.failureReason,
        })
        .catch((err) => logger.warn({ err }, 'Failed to enqueue failed payout notification'));
    }

    return formatPayoutResponse(failed);
  }

  // Gateway status is asynchronous (pending/processing)
  if (organizerEmail) {
    notify
      .organizerPayout({
        to: organizerEmail,
        userId: organizerId,
        payoutId: reservation.id,
        organizerName,
        amount: formatDecimal(reservation.amount),
        currency: 'ETB',
        payoutReference: reservation.payoutReference,
        status: PAYOUT_STATUS.PROCESSING,
        bankName: reservation.bankName,
        accountNumber: reservation.accountNumber,
        accountName: reservation.accountName,
      })
      .catch((err) => logger.warn({ err }, 'Failed to enqueue processing payout notification'));
  }

  return formatPayoutResponse(reservation);
}

/**
 * Directly queries the payment gateway to re-verify status of a pending or processing payout.
 *
 * @param {string} payoutIdOrRef Payout UUID or reference
 * @returns {Promise<object>} Updated payout projection
 */
export async function verifyPayoutStatus(payoutIdOrRef) {
  const payout = await organizerRepository.findPayoutById(payoutIdOrRef);
  if (!payout) {
    throw new NotFoundError('Payout record not found');
  }

  if (payout.status === PAYOUT_STATUS.COMPLETED || payout.status === PAYOUT_STATUS.FAILED) {
    return formatPayoutResponse(payout);
  }

  const verified = await chapaClient.verifyTransfer(payout.payoutReference);

  const organizer = await usersRepository.findById(payout.organizerId);
  const organizerEmail = organizer?.email || organizer?.organizerVerification?.applicantEmail;
  const organizerName = organizer?.name || organizer?.username || 'Organizer';

  if (verified.status === 'success') {
    const updated = await organizerRepository.updatePayout(payout.id, {
      status: PAYOUT_STATUS.COMPLETED,
      gatewayReference: verified.gatewayReference || payout.gatewayReference,
      processedAt: new Date(),
    });

    await auditService.record({
      userId: null,
      action: AUDIT_ACTIONS.ORGANIZER_PAYOUT_COMPLETED,
      entityType: AUDIT_ENTITIES.PAYOUT,
      entityId: updated.id,
      metadata: {
        amount: formatDecimal(updated.amount),
        payoutReference: updated.payoutReference,
        gatewayReference: updated.gatewayReference,
        trigger: 'VERIFY_CHECK',
      },
    });

    if (organizerEmail) {
      notify
        .organizerPayout({
          to: organizerEmail,
          userId: organizer.id,
          payoutId: updated.id,
          organizerName,
          amount: formatDecimal(updated.amount),
          currency: 'ETB',
          payoutReference: updated.payoutReference,
          status: PAYOUT_STATUS.COMPLETED,
          bankName: updated.bankName,
          accountNumber: updated.accountNumber,
          accountName: updated.accountName,
          processedAt: updated.processedAt,
        })
        .catch((err) => logger.warn({ err }, 'Failed to enqueue payout verified notification'));
    }

    return formatPayoutResponse(updated);
  }

  if (verified.status === 'failed' || verified.status === 'reversed') {
    const updated = await organizerRepository.updatePayout(payout.id, {
      status: PAYOUT_STATUS.FAILED,
      gatewayReference: verified.gatewayReference || payout.gatewayReference,
      failureReason: verified.raw?.message || 'Transfer rejected by gateway',
    });

    await auditService.record({
      userId: null,
      action: AUDIT_ACTIONS.ORGANIZER_PAYOUT_FAILED,
      entityType: AUDIT_ENTITIES.PAYOUT,
      entityId: updated.id,
      metadata: {
        amount: formatDecimal(updated.amount),
        payoutReference: updated.payoutReference,
        failureReason: updated.failureReason,
        trigger: 'VERIFY_CHECK',
      },
    });

    if (organizerEmail) {
      notify
        .organizerPayout({
          to: organizerEmail,
          userId: organizer.id,
          payoutId: updated.id,
          organizerName,
          amount: formatDecimal(updated.amount),
          currency: 'ETB',
          payoutReference: updated.payoutReference,
          status: PAYOUT_STATUS.FAILED,
          bankName: updated.bankName,
          accountNumber: updated.accountNumber,
          accountName: updated.accountName,
          failureReason: updated.failureReason,
        })
        .catch((err) => logger.warn({ err }, 'Failed to enqueue payout failure notification'));
    }

    return formatPayoutResponse(updated);
  }

  return formatPayoutResponse(payout);
}

/**
 * Idempotently processes a payout webhook notification dispatched by the gateway.
 *
 * @param {object} payload Parsed webhook body
 * @returns {Promise<{ status: string, alreadyFinalized?: boolean, payout: object }>}
 */
export async function processPayoutWebhook(payload) {
  const reference = payload?.reference || payload?.tx_ref || payload?.payoutReference;
  if (!reference) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Webhook payload missing payout reference');
  }

  const payout = await organizerRepository.findPayoutById(reference);
  if (!payout) {
    throw new NotFoundError('Payout record not found');
  }

  if (payout.status === PAYOUT_STATUS.COMPLETED || payout.status === PAYOUT_STATUS.FAILED) {
    return {
      status: payout.status,
      alreadyFinalized: true,
      payout: formatPayoutResponse(payout),
    };
  }

  // Server-to-server verification check
  const verified = await chapaClient.verifyTransfer(reference);

  const organizer = await usersRepository.findById(payout.organizerId);
  const organizerEmail = organizer?.email || organizer?.organizerVerification?.applicantEmail;
  const organizerName = organizer?.name || organizer?.username || 'Organizer';

  if (verified.status === 'success') {
    const updated = await organizerRepository.updatePayout(payout.id, {
      status: PAYOUT_STATUS.COMPLETED,
      gatewayReference: verified.gatewayReference || payout.gatewayReference,
      processedAt: new Date(),
    });

    await auditService.record({
      userId: null,
      action: AUDIT_ACTIONS.ORGANIZER_PAYOUT_COMPLETED,
      entityType: AUDIT_ENTITIES.PAYOUT,
      entityId: updated.id,
      metadata: {
        amount: formatDecimal(updated.amount),
        payoutReference: updated.payoutReference,
        gatewayReference: updated.gatewayReference,
        trigger: 'WEBHOOK',
      },
    });

    if (organizerEmail) {
      notify
        .organizerPayout({
          to: organizerEmail,
          userId: organizer.id,
          payoutId: updated.id,
          organizerName,
          amount: formatDecimal(updated.amount),
          currency: 'ETB',
          payoutReference: updated.payoutReference,
          status: PAYOUT_STATUS.COMPLETED,
          bankName: updated.bankName,
          accountNumber: updated.accountNumber,
          accountName: updated.accountName,
          processedAt: updated.processedAt,
        })
        .catch((err) => logger.warn({ err }, 'Failed to enqueue webhook payout completed email'));
    }

    return { status: PAYOUT_STATUS.COMPLETED, payout: formatPayoutResponse(updated) };
  }

  if (verified.status === 'failed' || verified.status === 'reversed') {
    const updated = await organizerRepository.updatePayout(payout.id, {
      status: PAYOUT_STATUS.FAILED,
      gatewayReference: verified.gatewayReference || payout.gatewayReference,
      failureReason: payload?.reason || verified.raw?.message || 'Transfer failed at destination bank',
    });

    await auditService.record({
      userId: null,
      action: AUDIT_ACTIONS.ORGANIZER_PAYOUT_FAILED,
      entityType: AUDIT_ENTITIES.PAYOUT,
      entityId: updated.id,
      metadata: {
        amount: formatDecimal(updated.amount),
        payoutReference: updated.payoutReference,
        failureReason: updated.failureReason,
        trigger: 'WEBHOOK',
      },
    });

    if (organizerEmail) {
      notify
        .organizerPayout({
          to: organizerEmail,
          userId: organizer.id,
          payoutId: updated.id,
          organizerName,
          amount: formatDecimal(updated.amount),
          currency: 'ETB',
          payoutReference: updated.payoutReference,
          status: PAYOUT_STATUS.FAILED,
          bankName: updated.bankName,
          accountNumber: updated.accountNumber,
          accountName: updated.accountName,
          failureReason: updated.failureReason,
        })
        .catch((err) => logger.warn({ err }, 'Failed to enqueue webhook payout failed email'));
    }

    return { status: PAYOUT_STATUS.FAILED, payout: formatPayoutResponse(updated) };
  }

  return { status: payout.status, payout: formatPayoutResponse(payout) };
}

/**
 * Retrieves a paginated list of payouts initiated by an organizer.
 *
 * @param {string} organizerId
 * @param {object} [query]
 * @returns {Promise<{ payouts: Array<object>, meta: object }>}
 */
export async function listOrganizerPayouts(organizerId, query = {}) {
  const { limit, offset, page } = getPagination(query.page, query.limit);

  const result = await organizerRepository.listOrganizerPayouts(organizerId, {
    status: query.status,
    from: query.from,
    to: query.to,
    page,
    limit,
  });

  const payouts = result.payouts.map(formatPayoutResponse);
  const meta = buildPaginationMeta(result.total, page, limit);

  return { payouts, meta };
}

/**
 * Retrieves detailed entity projection for an organizer payout, enforcing ownership.
 *
 * @param {string} organizerId Requesting organizer UUID
 * @param {string} payoutIdOrRef Payout UUID or unique payout reference
 * @returns {Promise<object>}
 */
export async function getOrganizerPayoutDetail(organizerId, payoutIdOrRef) {
  const payout = await organizerRepository.findPayoutById(payoutIdOrRef);
  if (!payout) {
    throw new NotFoundError('Payout record not found');
  }

  if (payout.organizerId !== organizerId) {
    throw new ForbiddenError('You do not have permission to view this payout');
  }

  return formatPayoutResponse(payout);
}

export default {
  apply,
  getOwnApplication,
  listApplications,
  getApplicationById,
  approveApplication,
  rejectApplication,
  formatDecimal,
  sanitizeCsvCell,
  getOrganizerDashboard,
  getEventSales,
  getEventAttendees,
  streamAttendeesCsv,
  getEventAnalytics,
  formatPayoutResponse,
  getPayoutBalance,
  orderPayout,
  verifyPayoutStatus,
  processPayoutWebhook,
  listOrganizerPayouts,
  getOrganizerPayoutDetail,
};
