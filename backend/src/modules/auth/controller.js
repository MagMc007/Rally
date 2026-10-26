import { authService } from './service.js';

/**
 * Handles GET /api/auth/me
 * Returns the current authenticated user's profile.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function getMe(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user);

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

export const authController = {
  getMe,
};

export default authController;
