/**
 * Lifecycle statuses for individual ticket instances.
 */
export const TICKET_STATUS = Object.freeze({
  VALID: 'VALID',
  USED: 'USED',
  CANCELLED: 'CANCELLED',
});

/**
 * Standard error codes for ticket validation and check-in workflows.
 */
export const TICKET_ERROR_CODES = Object.freeze({
  INVALID_QR: 'INVALID_QR',
  WRONG_EVENT: 'WRONG_EVENT',
  ALREADY_USED: 'ALREADY_USED',
  TICKET_CANCELLED: 'TICKET_CANCELLED',
  TICKET_NOT_FOUND: 'TICKET_NOT_FOUND',
  UNAUTHORIZED_CHECK_IN: 'UNAUTHORIZED_CHECK_IN',
});

/**
 * Cryptographic QR token and human-readable code configuration.
 */
export const QR_CONFIG = Object.freeze({
  CURRENT_VERSION: 1,
  TICKET_CODE_PREFIX: 'RLY-',
  TICKET_CODE_LENGTH: 8,
  // Crockford Base32 alphabet omitting ambiguous glyphs (0/O, 1/I/L)
  CODE_ALPHABET: '23456789ABCDEFGHJKMNPQRSTVWXYZ',
  DEFAULT_QR_MARGIN: 1,
  DEFAULT_QR_WIDTH: 300,
  ERROR_CORRECTION_LEVEL: 'M',
});

export default {
  TICKET_STATUS,
  TICKET_ERROR_CODES,
  QR_CONFIG,
};
