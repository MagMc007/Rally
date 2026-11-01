/**
 * Canonical payment status enumerations matching the database enum.
 */
export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
});

/**
 * Default base currency for ticket transactions and Chapa integration.
 */
export const PAYMENT_CURRENCY = 'ETB';

/**
 * Fallback commission percentage charged by the platform if settings are unavailable.
 */
export const DEFAULT_PLATFORM_FEE_PERCENT = 5.0;

/**
 * Safety time buffer in seconds required when validating unexpired holds before initiation.
 * Prevents checkout initialization if the hold window is within seconds of expiring.
 */
export const HOLD_EXPIRATION_BUFFER_SECONDS = 15;

export default {
  PAYMENT_STATUS,
  PAYMENT_CURRENCY,
  DEFAULT_PLATFORM_FEE_PERCENT,
  HOLD_EXPIRATION_BUFFER_SECONDS,
};
