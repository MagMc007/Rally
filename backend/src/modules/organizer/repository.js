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

export default {
  findByUserId,
  findById,
  create,
  updateByUserId,
  list,
  atomicUpdateStatus,
};
