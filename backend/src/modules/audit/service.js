import { logger } from '../../utils/logger.js';
import { auditRepository } from './repository.js';

/**
 * Records an audit log entry for domain events and sensitive administrative actions.
 *
 * In transactional mode (`tx` provided), the audit log is recorded inside the active
 * transaction so that failures trigger a clean atomic rollback.
 *
 * In standalone mode (`tx` omitted), non-critical failures are caught and logged to
 * prevent blocking or failing the originating request.
 *
 * @param {object} params
 * @param {string|null} [params.userId] The actor ID initiating the action
 * @param {string} params.action Domain action identifier from AUDIT_ACTIONS
 * @param {string} params.entityType Entity category from AUDIT_ENTITIES
 * @param {string} params.entityId Primary key UUID of the modified entity
 * @param {object|null} [params.metadata] Associated before/after payload
 * @param {string|null} [params.ip] Client IP address
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [tx] Optional transaction client
 * @returns {Promise<import('@prisma/client').AuditLog|null>}
 */
export async function log({ userId, action, entityType, entityId, metadata, ip }, tx) {
  const payload = {
    userId: userId || null,
    action,
    entityType,
    entityId,
    metadata: metadata || null,
    ipAddress: ip || null,
  };

  // 1. Transactional mode: Must commit or roll back atomically with business operations
  if (tx) {
    const entry = await auditRepository.create(payload, tx);
    logger.info(
      {
        actorId: payload.userId,
        action: payload.action,
        entityType: payload.entityType,
        entityId: payload.entityId,
        isTransaction: true,
      },
      'Audit Action Recorded'
    );
    return entry;
  }

  // 2. Standalone mode: Failure in non-critical audit path must not abort request
  try {
    const entry = await auditRepository.create(payload);
    logger.info(
      {
        actorId: payload.userId,
        action: payload.action,
        entityType: payload.entityType,
        entityId: payload.entityId,
        isTransaction: false,
      },
      'Audit Action Recorded'
    );
    return entry;
  } catch (error) {
    logger.error(
      {
        error: error.message,
        actorId: payload.userId,
        action: payload.action,
        entityType: payload.entityType,
        entityId: payload.entityId,
      },
      'Failed to record standalone audit log'
    );
    return null;
  }
}

/**
 * Retrieves a single audit log entry by UUID.
 *
 * @param {string} id
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<import('@prisma/client').AuditLog|null>}
 */
export async function getById(id, db) {
  return auditRepository.findById(id, db);
}

/**
 * Lists audit log entries matching filters with pagination.
 *
 * @param {object} [filters]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<{ logs: Array<import('@prisma/client').AuditLog>, total: number }>}
 */
export async function listLogs(filters, db) {
  return auditRepository.list(filters, db);
}

export const record = log;

export const audit = {
  log,
  record: log,
  getById,
  listLogs,
};

export default audit;

