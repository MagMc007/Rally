import { logger } from '../../utils/logger.js';

/**
 * Records an audit log entry for domain events and sensitive administrative actions.
 *
 * @param {object} params
 * @param {string|null} [params.userId] The actor ID initiating the action
 * @param {string} params.action Domain action identifier (e.g. USER_ROLE_CHANGED)
 * @param {string} params.entityType Entity category (e.g. USER)
 * @param {string} params.entityId Primary key UUID of the modified entity
 * @param {object} [params.metadata] Associated before/after payload
 * @param {string} [params.ip] Client IP address
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [tx] Optional transaction client
 * @returns {Promise<void>}
 */
export async function log({ userId, action, entityType, entityId, metadata, ip }, tx) {
  logger.info(
    {
      actorId: userId,
      action,
      entityType,
      entityId,
      metadata,
      ip,
      isTransaction: Boolean(tx),
    },
    'Audit Action Logged'
  );
}

export const audit = {
  log,
};

export default audit;
