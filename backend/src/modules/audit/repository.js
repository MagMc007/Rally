import { prisma } from '../../database/client.js';

/**
 * Persists an audit log entry.
 *
 * @param {object} data
 * @param {string|null} [data.userId] The ID of the actor performing the action
 * @param {string} data.action The action identifier from AUDIT_ACTIONS
 * @param {string} data.entityType The entity type identifier from AUDIT_ENTITIES
 * @param {string} data.entityId The target entity UUID
 * @param {object|null} [data.metadata] Metadata describing state before/after
 * @param {string|null} [data.ipAddress] Client IP address
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<import('@prisma/client').AuditLog>}
 */
export async function create(data, db = prisma) {
  const client = db ?? prisma;

  return client.auditLog.create({
    data: {
      userId: data.userId || null,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      metadata: data.metadata ?? null,
      ipAddress: data.ipAddress ?? null,
    },
  });
}

/**
 * Retrieves a single audit log entry by its primary UUID.
 *
 * @param {string} id
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<import('@prisma/client').AuditLog|null>}
 */
export async function findById(id, db = prisma) {
  const client = db ?? prisma;

  return client.auditLog.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
        },
      },
    },
  });
}

/**
 * Lists audit log entries matching filters with pagination.
 *
 * @param {object} [filters]
 * @param {string} [filters.entityType]
 * @param {string} [filters.entityId]
 * @param {string} [filters.userId]
 * @param {string} [filters.action]
 * @param {Date|string} [filters.from]
 * @param {Date|string} [filters.to]
 * @param {number} [filters.limit=20]
 * @param {number} [filters.offset=0]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ logs: Array<import('@prisma/client').AuditLog>, total: number }>}
 */
export async function list(filters = {}, db = prisma) {
  const client = db ?? prisma;
  const where = {};

  if (filters.entityType) {
    where.entityType = filters.entityType;
  }

  if (filters.entityId) {
    where.entityId = filters.entityId;
  }

  if (filters.userId) {
    where.userId = filters.userId;
  }

  if (filters.action) {
    where.action = filters.action;
  }

  if (filters.from || filters.to) {
    where.createdAt = {};
    if (filters.from) {
      where.createdAt.gte = new Date(filters.from);
    }
    if (filters.to) {
      where.createdAt.lte = new Date(filters.to);
    }
  }

  const [logs, total] = await Promise.all([
    client.auditLog.findMany({
      where,
      take: filters.limit ?? 20,
      skip: filters.offset ?? 0,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
          },
        },
      },
    }),
    client.auditLog.count({ where }),
  ]);

  return { logs, total };
}

export const auditRepository = {
  create,
  findById,
  list,
};

export default auditRepository;
