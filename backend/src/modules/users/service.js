import { usersRepository } from './repository.js';
import { withTransaction } from '../../database/client.js';
import { audit } from '../audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../audit/constants.js';
import { getPagination, buildPaginationMeta } from '../../utils/pagination.js';
import { NotFoundError, ConflictError } from '../../utils/errors.js';

/**
 * Retrieves the authenticated user's own profile including verified email.
 *
 * @param {string} userId User UUID
 * @param {string} email Authenticated email address
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<object>}
 */
export async function getOwnProfile(userId, email, db) {
  const user = await usersRepository.findById(userId, db);

  if (!user) {
    throw new NotFoundError('User profile not found');
  }

  return {
    id: user.id,
    email: email || null,
    name: user.name,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Updates the authenticated user's name and unique username.
 *
 * @param {string} userId User UUID
 * @param {string} email Authenticated email address
 * @param {object} data
 * @param {string} [data.name]
 * @param {string} [data.username]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<object>}
 */
export async function updateOwnProfile(userId, email, data, db) {
  if (data.username) {
    const existing = await usersRepository.findByUsername(data.username, db);
    if (existing && existing.id !== userId) {
      throw new ConflictError('Username is already taken');
    }
  }

  const updated = await usersRepository.updateProfile(userId, data, db);

  return {
    id: updated.id,
    email: email || null,
    name: updated.name,
    username: updated.username,
    role: updated.role,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

/**
 * Retrieves a user's public profile projection. Sensitive data (email) is excluded.
 *
 * @param {string} userId Target user UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<object>}
 */
export async function getPublicProfile(userId, db) {
  const user = await usersRepository.findById(userId, db);

  if (!user) {
    throw new NotFoundError('User not found');
  }

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * Lists users with role filtering, searching, and pagination (Admin only).
 *
 * @param {object} query
 * @param {string} [query.role]
 * @param {string} [query.search]
 * @param {number} [query.page=1]
 * @param {number} [query.limit=20]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<{ users: Array<object>, meta: object }>}
 */
export async function listUsers(query = {}, db) {
  const { page, limit, offset } = getPagination(query);

  const { users, total } = await usersRepository.list(
    {
      role: query.role,
      search: query.search,
      limit,
      offset,
    },
    db
  );

  const safeUsers = users.map((u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  }));

  return {
    users: safeUsers,
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Changes a user's role while enforcing last-admin protection inside an atomic transaction.
 *
 * @param {string} actorId Admin performing the role change
 * @param {string} targetUserId Target user UUID
 * @param {string} newRole Target role ('USER', 'ORGANIZER', 'ADMIN')
 * @param {string} [ip] Client IP address
 * @returns {Promise<object>}
 */
export async function updateUserRole(actorId, targetUserId, newRole, ip = null) {
  return withTransaction(async (tx) => {
    const targetUser = await usersRepository.findById(targetUserId, tx);

    if (!targetUser) {
      throw new NotFoundError('Target user not found');
    }

    if (targetUser.role === newRole) {
      return {
        id: targetUser.id,
        name: targetUser.name,
        username: targetUser.username,
        role: targetUser.role,
        updatedAt: targetUser.updatedAt,
      };
    }

    // Guard against demoting the sole remaining administrator
    if (targetUser.role === 'ADMIN' && newRole !== 'ADMIN') {
      const adminCount = await usersRepository.countByRole('ADMIN', tx);
      if (adminCount <= 1) {
        throw new ConflictError('Cannot demote the last remaining administrator');
      }
    }

    const updated = await usersRepository.updateRole(targetUserId, newRole, tx);

    await audit.log(
      {
        userId: actorId,
        action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
        entityType: AUDIT_ENTITIES.USER,
        entityId: targetUserId,
        metadata: {
          before: { role: targetUser.role },
          after: { role: newRole },
        },
        ip,
      },
      tx
    );

    return {
      id: updated.id,
      name: updated.name,
      username: updated.username,
      role: updated.role,
      updatedAt: updated.updatedAt,
    };
  });
}

export const usersService = {
  getOwnProfile,
  updateOwnProfile,
  getPublicProfile,
  listUsers,
  updateUserRole,
};

export default usersService;
