import { prisma } from '../../database/client.js';

/**
 * Retrieves a user by their unique primary key UUID.
 *
 * @param {string} id User UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findById(id, db = prisma) {
  return db.user.findUnique({
    where: { id },
  });
}

/**
 * Retrieves a user by their unique username (case-insensitive).
 *
 * @param {string} username Desired username
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findByUsername(username, db = prisma) {
  if (!username) return null;
  return db.user.findUnique({
    where: { username: username.toLowerCase() },
  });
}

/**
 * Lists users with optional role filtering, substring search, and pagination.
 *
 * @param {object} params
 * @param {string} [params.role]
 * @param {string} [params.search]
 * @param {number} [params.limit=20]
 * @param {number} [params.offset=0]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ users: Array<object>, total: number }>}
 */
export async function list({ role, search, limit = 20, offset = 0 } = {}, db = prisma) {
  const where = {};

  if (role) {
    where.role = role;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { username: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
    }),
    db.user.count({ where }),
  ]);

  return { users, total };
}

/**
 * Updates a user's editable profile information.
 *
 * @param {string} id User UUID
 * @param {object} data
 * @param {string} [data.name]
 * @param {string|null} [data.username]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function updateProfile(id, data, db = prisma) {
  const updateData = {};

  if (data.name !== undefined) {
    updateData.name = data.name;
  }

  if (data.username !== undefined) {
    updateData.username = data.username ? data.username.toLowerCase() : null;
  }

  return db.user.update({
    where: { id },
    data: updateData,
  });
}

/**
 * Updates a user's role.
 *
 * @param {string} id User UUID
 * @param {string} role Target user_role enum ('USER', 'ORGANIZER', 'ADMIN')
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function updateRole(id, role, db = prisma) {
  return db.user.update({
    where: { id },
    data: { role },
  });
}

/**
 * Counts the number of users possessing a specific role.
 *
 * @param {string} role Target role (e.g. 'ADMIN')
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<number>}
 */
export async function countByRole(role, db = prisma) {
  return db.user.count({
    where: { role },
  });
}

/**
 * Idempotently creates or retrieves a user record during authentication synchronization.
 *
 * @param {object} params
 * @param {string} params.id Supabase auth user UUID
 * @param {string} params.name Extracted display name
 * @param {string} [params.role='USER'] Initial role
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function upsertFromAuth({ id, name, role = 'USER' }, db = prisma) {
  return db.user.upsert({
    where: { id },
    create: {
      id,
      name,
      role,
    },
    update: {},
  });
}

export const usersRepository = {
  findById,
  findByUsername,
  list,
  updateProfile,
  updateRole,
  countByRole,
  upsertFromAuth,
};

export default usersRepository;
