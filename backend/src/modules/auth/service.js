import { supabase, supabaseAdmin } from '../../config/supabase.js';
import { usersRepository } from '../users/repository.js';
import {
  NotFoundError,
  UnauthorizedError,
  ConflictError,
  ValidationError,
} from '../../utils/errors.js';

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
    const fallbackName =
      authContext.name || (authContext.email ? authContext.email.split('@')[0] : 'User');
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

/**
 * Registers a new user with Supabase Auth and provisions them into the application database.
 * Stores phone number in Supabase auth.users metadata and phone column.
 *
 * @param {object} params
 * @param {string} params.email
 * @param {string} params.password
 * @param {string} [params.name]
 * @param {string} [params.phone]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<{ user: object, session: object|null }>}
 */
export async function signup({ email, password, name, phone }, db) {
  const displayName = name?.trim() || email.split('@')[0];

  const metadata = {
    name: displayName,
    full_name: displayName,
  };

  if (phone) {
    metadata.phone = phone.trim();
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: metadata,
    },
  });

  if (error) {
    const msg = error.message?.toLowerCase() || '';
    if (
      msg.includes('already registered') ||
      msg.includes('already exists') ||
      msg.includes('duplicate')
    ) {
      throw new ConflictError(error.message || 'User with this email already exists');
    }
    throw new ValidationError(error.message || 'Registration failed');
  }

  if (!data?.user) {
    throw new ValidationError('User registration failed');
  }

  // Attempt to synchronize phone directly onto Supabase auth.users phone column
  if (phone && data.user.id && supabaseAdmin?.auth?.admin) {
    try {
      await supabaseAdmin.auth.admin.updateUserById(data.user.id, {
        phone: phone.trim(),
        phone_confirm: true,
      });
    } catch {
      // Non-blocking: metadata already contains phone number
    }
  }

  // Provision user into application PostgreSQL database
  const user = await usersRepository.upsertFromAuth(
    {
      id: data.user.id,
      name: displayName,
      role: 'USER',
    },
    db
  );

  return {
    user: {
      id: user.id,
      email: data.user.email,
      name: user.name,
      username: user.username,
      role: user.role,
      phone: phone || data.user.phone || data.user.user_metadata?.phone || null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    session: data.session || null,
  };
}

/**
 * Authenticates user credentials with Supabase Auth and returns profile with active session.
 *
 * @param {object} params
 * @param {string} params.email
 * @param {string} params.password
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<{ user: object, session: object }>}
 */
export async function login({ email, password }, db) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data?.session || !data?.user) {
    throw new UnauthorizedError(error?.message || 'Invalid email or password');
  }

  let user = await usersRepository.findById(data.user.id, db);

  if (!user) {
    const displayName =
      data.user.user_metadata?.full_name ||
      data.user.user_metadata?.name ||
      (data.user.email ? data.user.email.split('@')[0] : 'User');

    user = await usersRepository.upsertFromAuth(
      {
        id: data.user.id,
        name: displayName,
        role: 'USER',
      },
      db
    );
  }

  return {
    user: {
      id: user.id,
      email: data.user.email,
      name: user.name,
      username: user.username,
      role: user.role,
      phone: data.user.phone || data.user.user_metadata?.phone || null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    session: data.session,
  };
}

/**
 * Refreshes user session using a Supabase refresh token.
 * Rotates the refresh token and returns the refreshed profile and new session.
 *
 * @param {string} token Refresh token
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db]
 * @returns {Promise<{ user: object, session: object }>}
 */
export async function refreshToken(token, db) {
  if (!token) {
    throw new UnauthorizedError('Refresh token is required');
  }

  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: token,
  });

  if (error || !data?.session || !data?.user) {
    throw new UnauthorizedError(error?.message || 'Invalid or expired refresh token');
  }

  let user = await usersRepository.findById(data.user.id, db);

  if (!user) {
    const displayName =
      data.user.user_metadata?.full_name ||
      data.user.user_metadata?.name ||
      (data.user.email ? data.user.email.split('@')[0] : 'User');

    user = await usersRepository.upsertFromAuth(
      {
        id: data.user.id,
        name: displayName,
        role: 'USER',
      },
      db
    );
  }

  return {
    user: {
      id: user.id,
      email: data.user.email,
      name: user.name,
      username: user.username,
      role: user.role,
      phone: data.user.phone || data.user.user_metadata?.phone || null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    session: data.session,
  };
}

export const authService = {
  getCurrentUser,
  signup,
  login,
  refreshToken,
};

export default authService;
