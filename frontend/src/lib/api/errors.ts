import { ApiError, ApiErrorDetail, ApiErrorPayload } from '@/types/api';

/**
 * Type guard verifying if an unknown error matches the normalized ApiError interface.
 */
export function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    'code' in error &&
    'message' in error &&
    typeof (error as ApiError).status === 'number' &&
    typeof (error as ApiError).code === 'string' &&
    typeof (error as ApiError).message === 'string'
  );
}

/**
 * Normalizes HTTP, network, and envelope errors into a uniform ApiError structure.
 */
export function parseApiError(
  error: unknown,
  fallbackMessage = 'An unexpected error occurred. Please try again.'
): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>;

    if (err.status === 'FETCH_ERROR') {
      return {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network error. Please check your connection and try again.',
      };
    }

    if (err.status === 'TIMEOUT_ERROR') {
      return {
        status: 408,
        code: 'TIMEOUT_ERROR',
        message: 'The request timed out. Please try again.',
      };
    }

    if (err.status === 'PARSING_ERROR') {
      return {
        status: typeof err.originalStatus === 'number' ? err.originalStatus : 500,
        code: 'PARSING_ERROR',
        message: 'Received an unexpected response from the server.',
      };
    }

    const status = typeof err.status === 'number' ? err.status : 500;
    const data = err.data as ApiErrorPayload | Record<string, unknown> | undefined;

    if (data && typeof data === 'object') {
      // 1. Structured backend error envelope { success: false, error: { code, message, details } }
      if ('error' in data && data.error && typeof data.error === 'object') {
        const errorBody = data.error as { code?: string; message?: string; details?: ApiErrorDetail[] };
        return {
          status,
          code: errorBody.code || 'UNKNOWN_ERROR',
          message: errorBody.message || fallbackMessage,
          details: errorBody.details,
        };
      }

      // 2. Fallback for simple message object { message: '...' }
      if ('message' in data && typeof data.message === 'string') {
        return {
          status,
          code: (typeof data.code === 'string' && data.code) || 'API_ERROR',
          message: data.message,
        };
      }
    }

    // 3. HTTP status-specific defaults
    if (status === 401) {
      return { status: 401, code: 'UNAUTHORIZED', message: 'Authentication required. Please sign in.' };
    }
    if (status === 403) {
      return { status: 403, code: 'FORBIDDEN', message: 'You do not have permission to perform this action.' };
    }
    if (status === 404) {
      return { status: 404, code: 'NOT_FOUND', message: 'The requested resource was not found.' };
    }
    if (status === 409) {
      return { status: 409, code: 'CONFLICT', message: 'A conflict occurred with existing resource state.' };
    }
    if (status === 429) {
      return { status: 429, code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests. Please slow down.' };
    }
    if (status >= 500) {
      return { status, code: 'INTERNAL_SERVER_ERROR', message: 'A server error occurred. Please try again later.' };
    }

    if (typeof err.message === 'string') {
      return {
        status,
        code: 'CLIENT_ERROR',
        message: err.message,
      };
    }
  }

  return {
    status: 500,
    code: 'UNKNOWN_ERROR',
    message: fallbackMessage,
  };
}

