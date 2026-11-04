import { authService } from './service.js';
import { ValidationError } from '../../utils/errors.js';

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

/**
 * Sets session for current user
 */
export async function setSession(req, res, next) {
  try {
    const { accessToken, refreshToken } = req.body || {};

    if (!accessToken) {
      throw new ValidationError('Access token is required');
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const cookieOptions = {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax',
      path: '/',
      maxAge: 60 * 60 * 1000, // 1 hour
    };

    res.cookie('access_token', accessToken, cookieOptions);
    if (refreshToken) {
      res.cookie('refresh_token', refreshToken, {
        ...cookieOptions,
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });
    }

    res.status(200).json({ success: true, message: 'Session cookie set' });
  } catch (error) {
    next(error);
  }
}

/**
 * Logs out current user by clearing the session cookies
 */
export async function logout(req, res) {
  const isProduction = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/',
  };

  res.clearCookie('access_token', cookieOptions);
  res.clearCookie('refresh_token', cookieOptions);
  res.status(200).json({ success: true, message: 'Logged out successfully' });
}

export const authController = {
  getMe,
  logout,
  setSession,
};

export default authController;
