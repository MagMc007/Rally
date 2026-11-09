/**
 * Verification status states for organizer applications.
 */
export const VERIFICATION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

/**
 * Array of all supported verification status values.
 */
export const VERIFICATION_STATUSES = Object.freeze(Object.values(VERIFICATION_STATUS));

/**
 * Payout processing lifecycle status states.
 */
export const PAYOUT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
});

/**
 * Array of all supported payout status values.
 */
export const PAYOUT_STATUSES = Object.freeze(Object.values(PAYOUT_STATUS));

export default {
  VERIFICATION_STATUS,
  VERIFICATION_STATUSES,
  PAYOUT_STATUS,
  PAYOUT_STATUSES,
};
