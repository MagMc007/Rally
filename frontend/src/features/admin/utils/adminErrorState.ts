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

/**
 * Presentation states shared by every administrative data view.
 */
export type AdminViewState =
  | 'loading'
  | 'session-expired'
  | 'forbidden'
  | 'rate-limited'
  | 'error'
  | 'empty'
  | 'ready';

/**
 * Resolves the presentation state of an administrative view from fetch status,
 * data presence and a normalized API error. Authentication failures are surfaced
 * as a session-expired state because the base query owns token refresh.
 *
 * @param {object} params View state inputs
 * @param {boolean} [params.isLoading] Whether the initial query is in flight
 * @param {boolean} [params.hasData] Whether the query returned displayable data
 * @param {unknown} [params.error] Normalized rejection value from the query
 * @returns {AdminViewState} State the view should render
 */
export function resolveAdminViewState({
  isLoading = false,
  hasData = false,
  error,
}: {
  isLoading?: boolean;
  hasData?: boolean;
  error?: unknown;
}): AdminViewState {
  if (isLoading) {
    return 'loading';
  }

  if (error) {
    if (isApiError(error) && error.status === 401) {
      return 'session-expired';
    }

    const failure = resolveAdminMutationFailure(error);
    if (failure === 'forbidden') {
      return 'forbidden';
    }
    if (failure === 'rate-limited') {
      return 'rate-limited';
    }
    return 'error';
  }

  return hasData ? 'ready' : 'empty';
}
