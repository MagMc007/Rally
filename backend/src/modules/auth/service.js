import { usersRepository } from '../users/repository.js';
import { NotFoundError } from '../../utils/errors.js';

/**
 * Retrieves the current authenticated user's profile, performing an idempotent
 * synchronization upsert if the record has not yet been mirrored into the application schema.
 *
 * @param {object} authContext Consolidated user context from authentication middleware
 * @param {string} authContext.id User UUID
 * @param {string} authContext.email User email address
 * @param {string} [authContext.name] Display name
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<object>} User profile response DTO
 */
export async function getCurrentUser(authContext, db) {
  if (!authContext?.id) {
    throw new NotFoundError('User context not found');
  }

  let user = await usersRepository.findById(authContext.id, db);

  if (!user) {
    const fallbackName = authContext.name || (authContext.email ? authContext.email.split('@')[0] : 'User');
    user = await usersRepository.upsertFromAuth(
      {
        id: authContext.id,
        name: fallbackName,
        role: 'USER',
      },
      db
    );
  }

  return {
    id: user.id,
    email: authContext.email || null,
    name: user.name,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export const authService = {
  getCurrentUser,
};

export default authService;
