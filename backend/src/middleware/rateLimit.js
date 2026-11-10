import rateLimit, { MemoryStore, ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';
import { ForbiddenError, RateLimitError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const WEBHOOK_PATHS = [
  '/api/payments/webhook',
  '/api/webhooks/chapa',
  '/api/organizers/payouts/webhook',
  '/api/payouts/webhook',
];

export const EXEMPT_GLOBAL_PATHS = ['/health', ...WEBHOOK_PATHS];

let rateLimitTestEnabled = false;
const registeredStores = [];

/**
 * Enables or disables rate limiting when running under NODE_ENV=test.
 *
 * @param {boolean} enabled
 */
export function setRateLimitTestMode(enabled) {
  rateLimitTestEnabled = Boolean(enabled);
}

/**
 * Resets all registered in-memory rate limit counters (primarily for test isolation).
 *
 * @returns {Promise<void>}
 */
export async function resetAllRateLimiters() {
  await Promise.all(
    registeredStores.map((store) => (typeof store.resetAll === 'function' ? store.resetAll() : undefined))
  );
}

/**
 * Normalizes an IP address by stripping IPv4-mapped IPv6 prefixes.
 *
 * @param {string|undefined} ip
 * @returns {string}
 */
export function normalizeIp(ip) {
  if (!ip) return '';
  return String(ip).replace(/^::ffff:/i, '').trim();
}

/**
 * Generates a normalized IP rate-limit key compatible with IPv4 and IPv6 subnets.
 *
 * @param {import('express').Request} req
 * @returns {string}
 */
export function ipRateKey(req) {
  const rawIp = req.ip || req.socket?.remoteAddress || '127.0.0.1';
  return `ip:${ipKeyGenerator(rawIp)}`;
}

/**
 * Generates a user-scoped rate-limit key when authenticated, falling back to normalized IP.
 *
 * @param {import('express').Request} req
 * @returns {string}
 */
export function userRateKey(req) {
  if (req.user?.id) {
    return `user:${req.user.id}`;
  }
  return ipRateKey(req);
}

/**
 * Normalizes a request path by stripping query strings and trailing slashes.
 *
 * @param {string} urlPath
 * @returns {string}
 */
function normalizePath(urlPath) {
  const clean = (urlPath || '/').split('?')[0];
  return clean.length > 1 ? clean.replace(/\/+$/, '') : clean;
}

/**
 * Factory for Express rate-limiting middleware with standard Rally error envelope and Retry-After header.
 *
 * @param {object} options
 * @param {number} options.windowMs Time window in milliseconds
 * @param {number} options.limit Maximum allowed requests per window
 * @param {(req: import('express').Request) => string} [options.keyGenerator=ipRateKey]
 * @param {(req: import('express').Request) => boolean} [options.skip]
 * @param {string} [options.message='Too many requests, please try again later']
 * @returns {import('express-rate-limit').RateLimitRequestHandler}
 */
export function createRateLimiter({
  windowMs,
  limit,
  keyGenerator = ipRateKey,
  skip,
  message = 'Too many requests, please try again later',
}) {
  const store = new MemoryStore();
  registeredStores.push(store);

  return rateLimit({
    windowMs,
    limit,
    store,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator,
    skip: (req) => {
      if (env.NODE_ENV === 'test' && !rateLimitTestEnabled) {
        return true;
      }
      return typeof skip === 'function' ? skip(req) : false;
    },
    handler: (req, res, next, optionsUsed) => {
      const resetTimeMs = req.rateLimit?.resetTime
        ? req.rateLimit.resetTime.getTime() - Date.now()
        : optionsUsed.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil(resetTimeMs / 1000));

      res.setHeader('Retry-After', String(retryAfterSeconds));
      next(new RateLimitError(message));
    },
  });
}

// Global per-IP limiter (300 requests / 15 minutes), exempting health checks and verified webhooks
export const globalLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  keyGenerator: ipRateKey,
  skip: (req) => {
    const path = normalizePath(req.originalUrl || req.path);
    return EXEMPT_GLOBAL_PATHS.includes(path);
  },
  message: 'Too many requests from this IP address, please try again later',
});

// Public event discovery limiter (50 requests / 1 minute per IP)
export const discoveryLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 50,
  keyGenerator: ipRateKey,
  message: 'Too many discovery requests, please slow down and try again shortly',
});

// Order creation limiter (10 requests / 1 minute per authenticated user)
export const orderCreationLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: userRateKey,
  message: 'Too many order attempts, please wait a minute before trying again',
});

// Payment initiation limiter (10 requests / 1 minute per authenticated user)
export const paymentInitLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: userRateKey,
  message: 'Too many payment initiation attempts, please wait a minute before trying again',
});

// Gate check-in scanner limiter (120 requests / 1 minute per organizer)
export const checkInLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: userRateKey,
  message: 'Check-in scan rate limit exceeded, please pause briefly before scanning again',
});

// Organizer onboarding application limiter (5 requests / 1 hour per user)
export const organizerApplyLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: userRateKey,
  message: 'Too many organizer application attempts, please try again later',
});

// Refund request limiter (5 requests / 1 hour per user)
export const refundRequestLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: userRateKey,
  message: 'Too many refund requests, please try again later',
});

// Organizer payout disbursement limiter (5 requests / 1 hour per user)
export const payoutOrderLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: userRateKey,
  message: 'Too many payout requests, please try again later',
});

// Authentication endpoint brute-force limiter (20 requests / 15 minutes per IP)
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: ipRateKey,
  message: 'Too many authentication attempts, please try again later',
});

/**
 * Optional webhook source IP allowlist middleware.
 * When CHAPA_WEBHOOK_IPS is configured, rejects webhook calls from unlisted IP addresses.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function verifyWebhookIp(req, res, next) {
  const allowedIps = env.chapaWebhookIpsList;
  if (!allowedIps || allowedIps.length === 0) {
    return next();
  }

  const clientIp = normalizeIp(req.ip || req.socket?.remoteAddress);
  const normalizedAllowed = allowedIps.map(normalizeIp);

  if (!clientIp || !normalizedAllowed.includes(clientIp)) {
    logger.warn({ clientIp, path: req.originalUrl }, 'Blocked webhook request from unlisted IP');
    return next(new ForbiddenError('Webhook source IP is not authorized'));
  }

  return next();
}

export default {
  WEBHOOK_PATHS,
  EXEMPT_GLOBAL_PATHS,
  setRateLimitTestMode,
  resetAllRateLimiters,
  normalizeIp,
  ipRateKey,
  userRateKey,
  createRateLimiter,
  globalLimiter,
  discoveryLimiter,
  orderCreationLimiter,
  paymentInitLimiter,
  checkInLimiter,
  organizerApplyLimiter,
  refundRequestLimiter,
  payoutOrderLimiter,
  authLimiter,
  verifyWebhookIp,
};

