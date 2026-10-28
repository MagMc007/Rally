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

export default {
  VERIFICATION_STATUS,
  VERIFICATION_STATUSES,
};
