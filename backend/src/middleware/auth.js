import { supabase } from '../config/supabase.js';
import { usersRepository } from '../modules/users/repository.js';
import { UnauthorizedError } from '../utils/errors.js';

/**
 * Extracts bearer token from Authorization header or HTTP cookies.
 * @param {import('express').Request} req
 * @returns {string|null}
 */
function extractToken(req) {
  if (req.cookies?.['access_token']) {
    return req.cookies['access_token'];
  }

  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.trim().split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return null;
  }

  return parts[1];
}

/**
 * Resolves user record from application database, running an upsert fallback if absent.
 * @param {object} authUser
 * @returns {Promise<object>}
 */
async function resolveApplicationUser(authUser) {
  let user = await usersRepository.findById(authUser.id);

  if (!user) {
    const displayName =
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      (authUser.email ? authUser.email.split('@')[0] : 'User');

    user = await usersRepository.upsertFromAuth({
      id: authUser.id,
      name: displayName,
      role: 'USER',
    });
  }

  return user;
}

/**
 * Middleware that requires a valid Supabase authentication token.
 * Attaches the authenticated user context to req.user.
 */
export async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);

    if (!token) {
      throw new UnauthorizedError('Authentication token is missing or malformed');
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      const isExpired = error?.message?.toLowerCase()?.includes('expired');
      const errorCode = isExpired ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED';
      const errorMessage = isExpired
        ? 'Authentication token has expired'
        : (error?.message || 'Invalid or expired authentication token');

      throw new UnauthorizedError(errorMessage, errorCode);
    }

    const authUser = data.user;
    const dbUser = await resolveApplicationUser(authUser);

    req.user = {
      id: dbUser.id,
      email: authUser.email,
      role: dbUser.role,
      name: dbUser.name,
      username: dbUser.username,
    };

    req.auditContext = {
      userId: dbUser.id,
      ip: req.auditContext?.ip || req.ip || req.socket?.remoteAddress || null,
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware that optionally resolves authentication if token is provided.
 * If no token is provided, execution proceeds with req.user = null.
 */
export async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);

    if (!token) {
      req.user = null;
      return next();
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      const isExpired = error?.message?.toLowerCase()?.includes('expired');
      const errorCode = isExpired ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED';
      const errorMessage = isExpired
        ? 'Authentication token has expired'
        : (error?.message || 'Invalid or expired authentication token');

      throw new UnauthorizedError(errorMessage, errorCode);
    }

    const authUser = data.user;
    const dbUser = await resolveApplicationUser(authUser);

    req.user = {
      id: dbUser.id,
      email: authUser.email,
      role: dbUser.role,
      name: dbUser.name,
      username: dbUser.username,
    };

    req.auditContext = {
      userId: dbUser.id,
      ip: req.auditContext?.ip || req.ip || req.socket?.remoteAddress || null,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export default {
  requireAuth,
  optionalAuth,
};
