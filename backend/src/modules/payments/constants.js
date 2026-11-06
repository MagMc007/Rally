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
 * Canonical refund status enumerations matching the database enum.
 */
export const REFUND_STATUS = Object.freeze({
  REQUESTED: 'REQUESTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  PROCESSED: 'PROCESSED',
  FAILED: 'FAILED',
});

/**
 * Domain-specific error codes for refund processing and eligibility checks.
 */
export const REFUND_ERROR_CODES = Object.freeze({
  PAYMENT_NOT_FOUND: 'PAYMENT_NOT_FOUND',
  PAYMENT_NOT_SUCCESSFUL: 'PAYMENT_NOT_SUCCESSFUL',
  ORDER_NOT_PAID: 'ORDER_NOT_PAID',
  REFUND_ALREADY_OPEN: 'REFUND_ALREADY_OPEN',
  TICKET_ALREADY_USED: 'TICKET_ALREADY_USED',
  EVENT_ALREADY_STARTED: 'EVENT_ALREADY_STARTED',
  REFUND_NOT_FOUND: 'REFUND_NOT_FOUND',
  INVALID_REFUND_STATUS: 'INVALID_REFUND_STATUS',
  GATEWAY_REFUND_FAILED: 'GATEWAY_REFUND_FAILED',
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

/**
 * Cutoff window in hours before event startAt timestamp after which customer refunds are blocked.
 * 0 indicates refunds are accepted until the event start timestamp.
 */
export const REFUND_CUTOFF_HOURS_BEFORE_EVENT = 0;

/**
 * Default batch size for background refund processing workers.
 */
export const DEFAULT_REFUND_BATCH_SIZE = 20;

export default {
  PAYMENT_STATUS,
  REFUND_STATUS,
  REFUND_ERROR_CODES,
  PAYMENT_CURRENCY,
  DEFAULT_PLATFORM_FEE_PERCENT,
  HOLD_EXPIRATION_BUFFER_SECONDS,
  REFUND_CUTOFF_HOURS_BEFORE_EVENT,
  DEFAULT_REFUND_BATCH_SIZE,
};
