import { isApiError, parseApiError } from '@/lib/api/errors';
import { getErrorMessage } from '@/lib/constants/error-codes';
import type { ApiError } from '@/types/api';
import type { CheckInOutcome, CheckInResult } from '../types/checkIn.types';

/**
 * Reads the recorded check-in time from an API error's details.
 * The backend has historically supplied either a list of objects or a bare
 * string there, so the value is inspected as unknown before it is used.
 *
 * @param {unknown} details Raw details field from a normalized API error
 * @returns {string | null} ISO timestamp when available, otherwise null
 */
function extractCheckedInAt(details: unknown): string | null {
  if (!Array.isArray(details)) {
    return null;
  }

  for (const detail of details) {
    if (typeof detail !== 'object' || detail === null) {
      continue;
    }

    const value = (detail as { checkedInAt?: unknown }).checkedInAt;
    if (typeof value === 'string' && value.trim()) {
      return value;
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
  }

  return null;
}

/**
 * Converts a check-in response into the outcome rendered by the result panel.
 * Dedicated backend codes take precedence; HTTP status covers errors that
 * arrive with a generic code. Unrecognised codes keep the server message.
 *
 * @param {CheckInResult | null | undefined} result Payload from a successful request
 * @param {unknown} [error] Rejection value from a failed request
 * @returns {CheckInOutcome} Outcome consumed by the view
 */
export function resolveCheckInOutcome(
  result: CheckInResult | null | undefined,
  error?: unknown
): CheckInOutcome {
  if (result) {
    return { kind: 'success', result };
  }

  if (error === undefined || error === null) {
    return { kind: 'idle' };
  }

  const apiError: ApiError = isApiError(error)
    ? error
    : parseApiError(error, 'The ticket could not be checked in.');
  const message = getErrorMessage(apiError);

  switch (apiError.code) {
    case 'INVALID_QR':
      return { kind: 'invalid-qr', message };
    case 'WRONG_EVENT':
      return { kind: 'wrong-event', message };
    case 'TICKET_NOT_FOUND':
      return { kind: 'not-found', message };
    case 'UNAUTHORIZED_CHECK_IN':
      return { kind: 'forbidden', message };
    case 'ALREADY_USED':
      return {
        kind: 'already-used',
        checkedInAt: extractCheckedInAt(apiError.details),
        message,
      };
    case 'TICKET_CANCELLED':
      return { kind: 'cancelled', message };
    case 'RATE_LIMIT_EXCEEDED':
      return { kind: 'rate-limited', message };
    default:
      break;
  }

  switch (apiError.status) {
    case 400:
      return { kind: 'invalid-qr', message };
    case 401:
    case 403:
      return { kind: 'forbidden', message };
    case 404:
      return { kind: 'not-found', message };
    case 429:
      return { kind: 'rate-limited', message };
    default:
      return { kind: 'error', message };
  }
}
