import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

/**
 * Middleware factory that enforces role-based access control.
 * Administrators are granted access across lower-tier role requirements.
 *
 * @param  {...string} roles Allowed roles for the endpoint
 * @returns {import('express').RequestHandler}
 */
export function requireRole(...roles) {
  const allowedRoles = roles.flat();

  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    // Administrators bypass checks for lower-tier roles
    if (req.user.role === 'ADMIN') {
      return next();
    }

    if (allowedRoles.includes(req.user.role)) {
      return next();
    }

    return next(new ForbiddenError('Insufficient permissions to access this resource'));
  };
}

export default {
  requireRole,
};
