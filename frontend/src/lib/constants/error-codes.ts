/**
 * Maps backend error codes to user-facing copy and the UI behaviour they trigger.
 * Codes with an empty message defer to the server message, which is rendered as text.
 * Unknown codes fall back to the server message so newly introduced errors never break a page.
 */

export type ErrorBehavior =
  | 'inline'
  | 'refetch-tiers'
  | 'link-to-order'
  | 'closed-state'
  | 'check-in-result'
  | 'toast';

export interface ErrorCodeDefinition {
  message: string;
  behavior: ErrorBehavior;
}

export interface ResolvedError {
  message: string;
  behavior: ErrorBehavior;
}

const DEFAULT_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/** Definitions for the error codes relevant to ticketing, orders and checkout. */
export const ERROR_CODE_MAP: Record<string, ErrorCodeDefinition> = {
  INSUFFICIENT_STOCK: {
    message: 'Not enough tickets are left in this tier. Try a smaller quantity.',
    behavior: 'refetch-tiers',
  },
  SOLD_OUT: {
    message: 'This ticket tier is sold out.',
    behavior: 'refetch-tiers',
  },
  PURCHASE_LIMIT_EXCEEDED: {
    message: 'You have reached the purchase limit for this ticket tier.',
    behavior: 'inline',
  },
  PENDING_ORDER_EXISTS: {
    message: 'You already have an active hold for these tickets.',
    behavior: 'link-to-order',
  },
  EVENT_CLOSED: {
    message: 'This event is closed for ticket sales.',
    behavior: 'closed-state',
  },
  INVALID_ORDER_STATUS: {
    message: 'This order can no longer be paid for.',
    behavior: 'inline',
  },
  ORDER_EXPIRED: {
    message: 'Your ticket hold has expired. Please start a new order.',
    behavior: 'inline',
  },
  INVALID_PAYMENT_AMOUNT: {
    message: 'This order does not require a payment.',
    behavior: 'inline',
  },
  MISSING_ORDER_ID: {
    message: 'An order is required before payment can begin.',
    behavior: 'inline',
  },
  // Generic fallbacks for 400, 401, 403, 404, 409 and 429 responses.
  CONFLICT: {
    message: '',
    behavior: 'inline',
  },
  VALIDATION_ERROR: {
    message: '',
    behavior: 'inline',
  },
  NOT_FOUND: {
    message: 'We could not find the requested resource.',
    behavior: 'toast',
  },
  FORBIDDEN: {
    message: 'You do not have access to this resource.',
    behavior: 'toast',
  },
  UNAUTHORIZED: {
    message: 'Please sign in to continue.',
    behavior: 'toast',
  },
  RATE_LIMIT_EXCEEDED: {
    message: 'Too many requests. Please wait a moment and try again.',
    behavior: 'toast',
  },

  // Gate check-in codes. Each maps to a dedicated result panel at the door.
  INVALID_QR: {
    message: 'This QR code is not valid or has been altered.',
    behavior: 'check-in-result',
  },
  WRONG_EVENT: {
    message: 'This ticket belongs to a different event.',
    behavior: 'check-in-result',
  },
  ALREADY_USED: {
    message: 'This ticket has already been checked in.',
    behavior: 'check-in-result',
  },
  TICKET_CANCELLED: {
    message: 'This pass is no longer valid for entry.',
    behavior: 'check-in-result',
  },
  TICKET_NOT_FOUND: {
    message: 'We could not find a ticket for this code.',
    behavior: 'check-in-result',
  },
  UNAUTHORIZED_CHECK_IN: {
    message: 'You do not have access to check in tickets for this event.',
    behavior: 'check-in-result',
  },
};

/**
 * Extracts code and message fields from any error-like value without assuming a concrete type.
 *
 * @param {unknown} error Rejection value from an API call or a thrown error
 * @returns {{ code?: unknown, message?: unknown }} Extracted fields
 */
function getErrorFields(error: unknown): { code?: unknown; message?: unknown } {
  if (typeof error !== 'object' || error === null) {
    return {};
  }
  return error as { code?: unknown; message?: unknown };
}

/**
 * Resolves an error into display copy and the behaviour the view should perform.
 *
 * @param {unknown} error Normalized ApiError or any error-like rejection value
 * @returns {ResolvedError} Message to display and the associated behaviour
 */
export function resolveErrorDisplay(error: unknown): ResolvedError {
  const fields = getErrorFields(error);
  const code = typeof fields.code === 'string' ? fields.code : '';
  const serverMessage =
    typeof fields.message === 'string' && fields.message.trim()
      ? fields.message.trim()
      : '';
  const definition = code ? ERROR_CODE_MAP[code] : undefined;

  if (!definition) {
    return {
      message: serverMessage || DEFAULT_ERROR_MESSAGE,
      behavior: 'toast',
    };
  }

  return {
    message: definition.message || serverMessage || DEFAULT_ERROR_MESSAGE,
    behavior: definition.behavior,
  };
}

/**
 * Returns only the display message for an error.
 *
 * @param {unknown} error Error-like rejection value
 * @returns {string} Safe user-facing message
 */
export function getErrorMessage(error: unknown): string {
  return resolveErrorDisplay(error).message;
}

/**
 * Returns only the behaviour associated with an error.
 *
 * @param {unknown} error Error-like rejection value
 * @returns {ErrorBehavior} Behaviour the view should perform
 */
export function getErrorBehavior(error: unknown): ErrorBehavior {
  return resolveErrorDisplay(error).behavior;
}
