import { prisma } from '../../database/client.js';

/**
 * Creates a new notification log entry.
 *
 * @param {Object} data
 * @param {string} [data.userId] - Optional recipient user UUID
 * @param {string} data.type - Notification domain type
 * @param {string} [data.entityId] - Optional associated domain entity UUID
 * @param {string} data.recipient - Target email address
 * @param {string} data.subject - Email subject
 * @param {string} data.template - Template identifier used
 * @param {string} [data.status='PENDING'] - Current dispatch status
 * @param {number} [data.attempts=0] - Initial attempt count
 * @param {import('@prisma/client').PrismaClient} [db=prisma] - Database or transaction client
 * @returns {Promise<Object>} Created notification log
 */
export async function createLog(data, db = prisma) {
  return await db.notificationLog.create({
    data: {
      userId: data.userId || null,
      type: data.type,
      entityId: data.entityId || null,
      recipient: data.recipient,
      subject: data.subject,
      template: data.template,
      status: data.status || 'PENDING',
      attempts: data.attempts || 0,
      error: data.error || null,
    },
  });
}

/**
 * Updates delivery status and attempt counters for a notification log.
 *
 * @param {string} id - Notification log UUID
 * @param {Object} updates
 * @param {string} [updates.status] - New notification status ('PENDING', 'SENT', 'FAILED')
 * @param {string} [updates.error] - Error message if dispatch failed
 * @param {number} [updates.attempts] - Updated attempt count
 * @param {Date} [updates.sentAt] - Timestamp of successful delivery
 * @param {import('@prisma/client').PrismaClient} [db=prisma]
 * @returns {Promise<Object>}
 */
export async function updateStatus(id, updates, db = prisma) {
  const updatePayload = {};

  if (updates.status !== undefined) updatePayload.status = updates.status;
  if (updates.error !== undefined) updatePayload.error = updates.error;
  if (updates.attempts !== undefined) updatePayload.attempts = updates.attempts;
  if (updates.sentAt !== undefined) updatePayload.sentAt = updates.sentAt;

  return await db.notificationLog.update({
    where: { id },
    data: updatePayload,
  });
}

/**
 * Finds an existing notification log matching the deduplication criteria (user_id, entity_id, type).
 * Primarily used to prevent duplicate dispatches such as automated event reminders.
 *
 * @param {Object} criteria
 * @param {string} criteria.userId - User UUID
 * @param {string} criteria.entityId - Entity UUID (e.g. event ID)
 * @param {string} criteria.type - Notification type identifier
 * @param {import('@prisma/client').PrismaClient} [db=prisma]
 * @returns {Promise<Object|null>}
 */
export async function findExistingLog({ userId, entityId, type }, db = prisma) {
  if (!userId || !entityId || !type) {
    return null;
  }

  return await db.notificationLog.findFirst({
    where: {
      userId,
      entityId,
      type,
    },
  });
}

/**
 * Finds a notification log by its primary UUID.
 *
 * @param {string} id
 * @param {import('@prisma/client').PrismaClient} [db=prisma]
 * @returns {Promise<Object|null>}
 */
export async function findById(id, db = prisma) {
  return await db.notificationLog.findUnique({
    where: { id },
  });
}

/**
 * Queries notification logs with optional filtering and pagination.
 *
 * @param {Object} [filters={}]
 * @param {string} [filters.userId]
 * @param {string} [filters.entityId]
 * @param {string} [filters.type]
 * @param {string} [filters.status]
 * @param {number} [filters.page=1]
 * @param {number} [filters.limit=20]
 * @param {import('@prisma/client').PrismaClient} [db=prisma]
 * @returns {Promise<{ logs: Array<Object>, total: number }>}
 */
export async function listLogs(filters = {}, db = prisma) {
  const { userId, entityId, type, status, page = 1, limit = 20 } = filters;
  const skip = (Math.max(1, page) - 1) * limit;

  const where = {};
  if (userId) where.userId = userId;
  if (entityId) where.entityId = entityId;
  if (type) where.type = type;
  if (status) where.status = status;

  const [logs, total] = await Promise.all([
    db.notificationLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    db.notificationLog.count({ where }),
  ]);

  return { logs, total };
}
