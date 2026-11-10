import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { chapaConfig } from '../../config/chapa.js';

export const DEFAULT_CHAPA_TIMEOUT_MS = 15000;

let fetchOverride = null;

/**
 * Custom error representing a failure during communication with the Chapa payment gateway.
 */
export class ChapaApiError extends AppError {
  /**
   * @param {number} statusCode HTTP status code representing the failure
   * @param {string} code Domain error code
   * @param {string} message Human-readable error description
   * @param {Array<any>} [details=[]] Specific error metadata
   */
  constructor(statusCode, code, message, details = []) {
    super(statusCode, code, message, details);
  }
}

/**
 * Overrides the internal fetch implementation, primarily for unit and integration testing.
 *
 * @param {Function|null} customFetch Mocked fetch function or null to reset
 */
export function setFetchOverride(customFetch) {
  fetchOverride = customFetch;
}

/**
 * Retrieves the active fetch implementation.
 *
 * @returns {Function}
 */
function getFetch() {
  return fetchOverride || globalThis.fetch;
}

/**
 * Sanitizes sensitive credentials (such as Chapa API keys) from error text and logs.
 *
 * @param {Error|object|string} error
 * @returns {string}
 */
export function sanitizeChapaError(error) {
  if (!error) return 'Unknown payment gateway error';
  const message = error.message || String(error);
  return message
    .replace(/CHASECK_(TEST|LIVE)-[a-zA-Z0-9_-]+/g, 'CHASECK_***')
    .replace(/Bearer\s+[a-zA-Z0-9_.-]+/gi, 'Bearer ***');
}

/**
 * Executes an HTTP request to the Chapa API with an enforced timeout and sanitized error handling.
 *
 * @param {string} endpoint API endpoint relative to base URL or full URL
 * @param {object} options Fetch options (method, headers, body)
 * @param {number} [timeoutMs=DEFAULT_CHAPA_TIMEOUT_MS] Request timeout limit in milliseconds
 * @returns {Promise<object>} Parsed JSON response from Chapa
 */
async function executeChapaRequest(endpoint, options = {}, timeoutMs = DEFAULT_CHAPA_TIMEOUT_MS) {
  const cleanBase = chapaConfig.baseUrl.replace(/\/payments\/hosted\/?$/, '').replace(/\/+$/, '');
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = endpoint.startsWith('http') ? endpoint : `${cleanBase}${cleanEndpoint}`;
  const fetchFn = getFetch();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    ...chapaConfig.getHeaders(),
    ...(options.headers || {}),
  };

  try {
    const response = await fetchFn(url, {
      ...options,
      headers,
      signal: controller.signal,
    });

    clearTimeout(timer);

    let data;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = { message: text };
    }

    if (!response.ok) {
      const errorMessage = data?.message || `Gateway returned HTTP ${response.status}`;
      const sanitized = sanitizeChapaError(errorMessage);

      logger.warn(
        { status: response.status, endpoint },
        'Chapa API returned non-success response'
      );

      const mappedStatus = response.status >= 500 ? 502 : response.status;
      throw new ChapaApiError(
        mappedStatus,
        'PAYMENT_GATEWAY_ERROR',
        `Payment gateway error: ${sanitized}`,
        Array.isArray(data?.data) ? data.data : []
      );
    }

    if (data?.status === 'failed') {
      const message = sanitizeChapaError(data?.message || 'Transaction rejected by gateway');
      throw new ChapaApiError(
        400,
        'PAYMENT_GATEWAY_REJECTED',
        `Payment transaction rejected: ${message}`,
        data?.data ? [data.data] : []
      );
    }

    return data;
  } catch (error) {
    clearTimeout(timer);

    if (error instanceof ChapaApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      logger.error({ endpoint, timeoutMs }, 'Chapa gateway request timed out');
      throw new ChapaApiError(
        504,
        'PAYMENT_GATEWAY_TIMEOUT',
        'Payment gateway did not respond within the allocated time limit'
      );
    }

    const sanitizedMessage = sanitizeChapaError(error);
    logger.error({ error: sanitizedMessage, endpoint }, 'Network error communicating with Chapa');
    throw new ChapaApiError(
      502,
      'PAYMENT_GATEWAY_UNAVAILABLE',
      `Failed to connect to payment gateway: ${sanitizedMessage}`
    );
  }
}

/**
 * Initiates a hosted checkout transaction on the Chapa payment gateway.
 *
 * @param {object} params
 * @param {number|string} params.amount Transaction amount in ETB
 * @param {string} [params.currency='ETB'] ISO currency code (default: ETB)
 * @param {string} params.email Buyer email address
 * @param {string} [params.firstName='Customer'] Buyer first name
 * @param {string} [params.lastName=''] Buyer last name
 * @param {string} [params.phoneNumber] Buyer contact phone number
 * @param {string} params.txRef Unique internal transaction reference
 * @param {string} [params.callbackUrl] Webhook callback URL
 * @param {string} [params.returnUrl] User redirect URL after payment completion
 * @param {object} [params.customization] Custom display metadata for the checkout interface
 * @param {number} [timeoutMs] Optional custom timeout in milliseconds
 * @returns {Promise<{ checkoutUrl: string, raw: object }>}
 */
export async function initializePayment(
  {
    amount,
    currency = 'ETB',
    email,
    firstName = 'Customer',
    lastName = '',
    phoneNumber,
    txRef,
    callbackUrl = chapaConfig.callbackUrl,
    returnUrl = chapaConfig.returnUrl,
    customization = {},
  },
  timeoutMs = DEFAULT_CHAPA_TIMEOUT_MS
) {
  if (!amount || Number(amount) <= 0) {
    throw new ChapaApiError(400, 'INVALID_PAYMENT_AMOUNT', 'Payment amount must be greater than zero');
  }

  if (!email) {
    throw new ChapaApiError(400, 'MISSING_PAYER_EMAIL', 'Customer email is required for payment initiation');
  }

  if (!txRef) {
    throw new ChapaApiError(400, 'MISSING_TX_REF', 'Transaction reference is required');
  }

  const payload = {
    amount: String(Math.round(Number(amount) * 100)),
    currency,
    merchant_reference: txRef,
    tx_ref: txRef,
    email,
    first_name: firstName || 'Customer',
    last_name: lastName || '',
    customer: {
      email,
      first_name: firstName || 'Customer',
      last_name: lastName || '',
      ...(phoneNumber ? { phone_number: phoneNumber } : {}),
    },
    callback_url: callbackUrl,
    return_url: returnUrl,
    customization: {
      title: customization.title || 'Rally Event Ticket',
      description: customization.description || 'Ticket reservation payment',
      ...(customization.logo ? { logo: customization.logo } : {}),
    },
    ...(phoneNumber ? { phone_number: phoneNumber } : {}),
  };

  const response = await executeChapaRequest(
    '/payments/hosted',
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': txRef,
      },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );

  const checkoutUrl =
    response?.data?.checkout_url ||
    response?.data?.hosted_url ||
    response?.checkout_url;
  if (!checkoutUrl) {
    throw new ChapaApiError(
      502,
      'INVALID_GATEWAY_RESPONSE',
      'Payment gateway completed initialization but did not return a valid checkout URL'
    );
  }

  return {
    checkoutUrl,
    raw: response.data,
  };
}

/**
 * Directly queries the Chapa verification endpoint to verify payment authenticity and status.
 *
 * @param {string} txRef Internal transaction reference to verify
 * @param {number} [timeoutMs] Optional custom timeout in milliseconds
 * @returns {Promise<{
 *   status: string,
 *   amount: string,
 *   currency: string,
 *   paymentMethod: string|null,
 *   reference: string|null,
 *   txRef: string,
 *   raw: object
 * }>}
 */
export async function verifyPayment(txRef, timeoutMs = DEFAULT_CHAPA_TIMEOUT_MS) {
  if (!txRef) {
    throw new ChapaApiError(400, 'MISSING_TX_REF', 'Transaction reference is required for verification');
  }

  const response = await executeChapaRequest(
    `/payments/${encodeURIComponent(txRef)}/verify`,
    {
      method: 'GET',
    },
    timeoutMs
  );

  const data = response?.data || {};

  return {
    status: (data.status || 'unknown').toLowerCase(),
    amount:
      typeof data.amount !== 'undefined' && !isNaN(Number(data.amount))
        ? (Number(data.amount) / 100).toFixed(2)
        : '0.00',
    currency: data.currency || 'ETB',
    paymentMethod: data.payment_method || data.method || null,
    reference: data.chapa_reference || data.reference || null,
    txRef: data.merchant_reference || data.tx_ref || txRef,
    raw: data,
  };
}

/**
 * Initiates a refund request with the Chapa payment gateway.
 *
 * @param {object} params
 * @param {string} params.txRef Transaction reference
 * @param {number|string} [params.amount] Refund amount
 * @param {string} [params.reason] Reason for refund
 * @param {string} [params.idempotencyKey] Idempotency key for safe gateway retries
 * @param {number} [timeoutMs] Optional custom timeout in milliseconds
 * @returns {Promise<object>}
 */
export async function refundPayment(
  { txRef, amount, reason, idempotencyKey },
  timeoutMs = DEFAULT_CHAPA_TIMEOUT_MS
) {
  if (!txRef) {
    throw new ChapaApiError(400, 'MISSING_TX_REF', 'Transaction reference is required for refund');
  }

  const payload = {
    tx_ref: txRef,
    ...(amount ? { amount: String(Math.round(Number(amount) * 100)) } : {}),
    ...(reason ? { reason } : {}),
  };

  const response = await executeChapaRequest(
    '/refund',
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey || txRef,
      },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );

  return response?.data || response;
}

/**
 * Initiates a bank disbursement / transfer via Chapa.
 *
 * @param {object} params
 * @param {string|number} params.amount Amount in ETB
 * @param {string} [params.currency='ETB'] Currency code
 * @param {string} params.accountName Recipient account holder name
 * @param {string} params.accountNumber Recipient account number
 * @param {string} [params.bankCode] Bank code or slug (e.g. 'cbe', 'telebirr')
 * @param {string} [params.bankSlug] Bank slug alias
 * @param {string} [params.bankName] Bank or provider name
 * @param {string} params.reference Unique transfer reference
 * @param {string} [params.reason] Reason for payout disbursement
 * @param {object} [params.meta] Additional metadata
 * @param {number} [timeoutMs] Optional custom timeout in milliseconds
 * @returns {Promise<{ status: string, reference: string, gatewayReference: string|null, raw: object }>}
 */
export async function transferToBank(
  {
    amount,
    currency = 'ETB',
    accountName,
    accountNumber,
    bankCode,
    bankSlug,
    bankName,
    reference,
    reason = 'Organizer settlement payout disbursement',
    meta,
  },
  timeoutMs = DEFAULT_CHAPA_TIMEOUT_MS
) {
  if (!amount || Number(amount) <= 0) {
    throw new ChapaApiError(400, 'INVALID_TRANSFER_AMOUNT', 'Transfer amount must be greater than zero');
  }
  if (!accountName || !accountNumber) {
    throw new ChapaApiError(400, 'MISSING_ACCOUNT_DETAILS', 'Account name and account number are required');
  }
  if (!reference) {
    throw new ChapaApiError(400, 'MISSING_TRANSFER_REF', 'Transfer reference is required');
  }

  const resolvedSlug =
    bankSlug || bankCode || (bankName ? bankName.toLowerCase().replace(/\s+/g, '-') : 'bank');
  const resolvedBankName = bankName || bankCode || 'Bank';

  const payload = {
    amount: Number(amount),
    currency,
    merchant_reference: reference,
    reference,
    account: {
      account_number: accountNumber,
      account_name: accountName,
      bank_slug: resolvedSlug,
      bank_name: resolvedBankName,
    },
    reason,
    meta: meta || {
      payoutReference: reference,
    },
  };

  const response = await executeChapaRequest(
    '/transfers',
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': reference,
      },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );

  const data = response?.data || response;
  return {
    status: (data?.status || response?.status || 'success').toLowerCase(),
    reference: data?.merchant_reference || data?.reference || reference,
    gatewayReference: data?.chapa_reference || data?.id || null,
    raw: data,
  };
}

/**
 * Queries the transfer status directly from Chapa.
 *
 * @param {string} reference Internal payout / transfer reference
 * @param {number} [timeoutMs] Optional custom timeout in milliseconds
 * @returns {Promise<{ status: string, reference: string, gatewayReference: string|null, raw: object }>}
 */
export async function verifyTransfer(reference, timeoutMs = DEFAULT_CHAPA_TIMEOUT_MS) {
  if (!reference) {
    throw new ChapaApiError(400, 'MISSING_TRANSFER_REF', 'Transfer reference is required for verification');
  }

  const response = await executeChapaRequest(
    `/transfers/verify/${encodeURIComponent(reference)}`,
    {
      method: 'GET',
    },
    timeoutMs
  );

  const data = response?.data || {};
  return {
    status: (data.status || response?.status || 'unknown').toLowerCase(),
    reference: data.reference || reference,
    gatewayReference: data.chapa_reference || data.id || null,
    raw: data,
  };
}

export default {
  initializePayment,
  verifyPayment,
  refundPayment,
  transferToBank,
  verifyTransfer,
  setFetchOverride,
  sanitizeChapaError,
  ChapaApiError,
};
