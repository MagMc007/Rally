import { isApiError } from '@/lib/api/errors';

/**
 * View-level classification of a failed administrative mutation. The server
 * message remains the source of the inline copy; this classification only
 * selects the presentation state and never parses conflict text.
 */
export type AdminMutationFailure =
  | 'forbidden'
  | 'validation'
  | 'conflict'
  | 'rate-limited'
  | 'not-found'
  | 'generic';

/**
 * Classifies a normalized API error into an administrative view state.
 *
 * @param {unknown} error Rejection value from an administrative mutation
 * @returns {AdminMutationFailure} Presentation category for the failure
 */
export function resolveAdminMutationFailure(error: unknown): AdminMutationFailure {
  if (!isApiError(error)) {
    return 'generic';
  }

  if (error.status === 403) {
    return 'forbidden';
  }
  if (error.status === 400 || error.code === 'VALIDATION_ERROR') {
    return 'validation';
  }
  if (error.status === 409) {
    return 'conflict';
  }
  if (error.status === 429) {
    return 'rate-limited';
  }
  if (error.status === 404) {
    return 'not-found';
  }

  return 'generic';
}
