import { env } from '../../config/env.js';
import { withTransaction } from '../../database/client.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../utils/errors.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';
import { VERIFICATION_STATUS } from './constants.js';
import * as organizerRepository from './repository.js';
import * as usersRepository from '../users/repository.js';
import * as auditService from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import { notify } from '../notifications/service.js';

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

export default {
  apply,
  getOwnApplication,
  listApplications,
  getApplicationById,
  approveApplication,
  rejectApplication,
};
