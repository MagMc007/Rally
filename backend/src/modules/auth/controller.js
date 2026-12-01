import { env } from '../../config/env.js';
import { authService } from './service.js';
import { ValidationError, UnauthorizedError } from '../../utils/errors.js';

/**
 * Builds consistent cookie attributes for issuing and clearing session cookies.
 * Defaults to SameSite=None + Secure in production for cross-site (Vercel -> Azure) auth,
 * and omits `domain` unless COOKIE_DOMAIN is explicitly configured.
 *
 * @param {number} [maxAge] Optional cookie max-age in milliseconds
 * @returns {import('express').CookieOptions}
 */
function buildCookieOptions(maxAge) {
  const isProduction = env.NODE_ENV === 'production';
  const sameSite = env.COOKIE_SAME_SITE || (isProduction ? 'none' : 'lax');

  const options = {
    httpOnly: true,
    // Browsers reject SameSite=None cookies unless Secure=true
    secure: isProduction || sameSite === 'none',
    sameSite,
    path: '/',
  };

  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }

  if (maxAge !== undefined) {
    options.maxAge = maxAge;
  }

  return options;
}

/**
 * Attaches access_token and optional refresh_token cookies to the response.
 *
 * @param {import('express').Response} res
 * @param {{ access_token: string, refresh_token?: string }} session
 */
function setAuthCookies(res, session) {
  if (!session?.access_token) return;

  res.cookie('access_token', session.access_token, buildCookieOptions(60 * 60 * 1000));

  if (session.refresh_token) {
    res.cookie(
      'refresh_token',
      session.refresh_token,
      buildCookieOptions(30 * 24 * 60 * 60 * 1000)
    );
  }
}

/**
 * Handles POST /api/auth/signup
 * Registers a new user, optionally sets session cookies, and returns the user profile.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function signup(req, res, next) {
  try {
    const { user, session } = await authService.signup(req.body);

    if (session) {
      setAuthCookies(res, session);
    }

    res.status(201).json({
      success: true,
      data: { user },
      message: session
        ? 'User registered successfully'
        : 'Registration successful. Please verify your email before logging in.',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/auth/login
 * Authenticates user credentials, sets session cookies, and returns the user profile.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function login(req, res, next) {
  try {
    const { user, session } = await authService.login(req.body);

    setAuthCookies(res, session);

    res.status(200).json({
      success: true,
      data: { user },
      message: 'Logged in successfully',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/auth/refresh
 * Refreshes session tokens using the httpOnly refresh_token cookie (or body parameter),
 * rotates tokens, and writes updated cookies.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function refresh(req, res, next) {
  try {
    const token = req.cookies?.['refresh_token'] || req.body?.refreshToken;

    if (!token) {
      throw new UnauthorizedError('Refresh token is required');
    }

    const { user, session } = await authService.refreshToken(token);

    setAuthCookies(res, session);

    res.status(200).json({
      success: true,
      data: { user },
      message: 'Session refreshed successfully',
    });
  } catch (error) {
    const clearOptions = buildCookieOptions();
    res.clearCookie('access_token', clearOptions);
    res.clearCookie('refresh_token', clearOptions);

    next(error);
  }
}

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

    setAuthCookies(res, {
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    res.status(200).json({ success: true, message: 'Session cookie set' });
  } catch (error) {
    next(error);
  }
}

/**
 * Logs out current user by clearing the session cookies
 */
export async function logout(req, res) {
  const cookieOptions = buildCookieOptions();

  res.clearCookie('access_token', cookieOptions);
  res.clearCookie('refresh_token', cookieOptions);
  res.status(200).json({ success: true, message: 'Logged out successfully' });
}

export const authController = {
  getMe,
  signup,
  login,
  refresh,
  logout,
  setSession,
};

export default authController;
