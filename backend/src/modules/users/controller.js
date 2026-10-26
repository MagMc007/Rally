import { usersService } from './service.js';

/**
 * Handles GET /api/users/me
 * Retrieves the authenticated user's own profile.
 */
export async function getMe(req, res, next) {
  try {
    const profile = await usersService.getOwnProfile(req.user.id, req.user.email);
    res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/users/me
 * Updates the authenticated user's own profile.
 */
export async function updateMe(req, res, next) {
  try {
    const updated = await usersService.updateOwnProfile(req.user.id, req.user.email, req.body);
    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/users/:id
 * Retrieves a user's public profile projection.
 */
export async function getPublicUser(req, res, next) {
  try {
    const profile = await usersService.getPublicProfile(req.params.id);
    res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/users
 * Lists users with pagination and filters (Admin only).
 */
export async function listUsers(req, res, next) {
  try {
    const { users, meta } = await usersService.listUsers(req.query);
    res.status(200).json({
      success: true,
      data: users,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PATCH /api/users/:id/role
 * Updates a target user's role (Admin only).
 */
export async function updateRole(req, res, next) {
  try {
    const updated = await usersService.updateUserRole(
      req.user.id,
      req.params.id,
      req.body.role,
      req.auditContext?.ip || req.ip
    );
    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}


export const usersController = {
  getMe,
  updateMe,
  getPublicUser,
  listUsers,
  updateRole,
};

export default usersController;
