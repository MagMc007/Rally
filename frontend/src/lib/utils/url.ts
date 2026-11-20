/**
 * URL and query string utilities with security sanitization.
 */

/**
 * Validates and sanitizes an external or asset URL.
 * Rejects unsafe protocols (javascript:, data:, vbscript:) to prevent XSS.
 */
export function sanitizeUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  // Relative URLs starting with '/' are permitted (except protocol-relative '//')
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Validates a redirect target path (?next=) to prevent open-redirect vulnerabilities.
 * Ensures the target is a relative path on the same origin.
 */
export function getSafeRedirectUrl(
  next: string | null | undefined,
  fallback = '/'
): string {
  if (!next || typeof next !== 'string') {
    return fallback;
  }

  const trimmed = next.trim();

  // Must begin with single slash, not protocol-relative // and not containing backslashes
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed;
  }

  return fallback;
}

/**
 * Serializes an object of key-value pairs into a clean URL query string.
 * Strips undefined, null, and empty string parameters.
 */
export function buildQueryParams(params: Record<string, unknown>): string {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== '') {
          searchParams.append(key, String(item));
        }
      }
    } else {
      searchParams.set(key, String(value));
    }
  }

  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : '';
}

/**
 * Extracts and validates pagination query parameters from URL search params.
 */
export function parsePaginationParams(
  searchParams: URLSearchParams | Record<string, string | string[] | undefined>,
  defaults: { defaultPage?: number; defaultLimit?: number; maxLimit?: number } = {}
): { page: number; limit: number } {
  const { defaultPage = 1, defaultLimit = 20, maxLimit = 100 } = defaults;

  let rawPage: string | undefined;
  let rawLimit: string | undefined;

  if (searchParams instanceof URLSearchParams) {
    rawPage = searchParams.get('page') || undefined;
    rawLimit = searchParams.get('limit') || undefined;
  } else {
    rawPage = Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page;
    rawLimit = Array.isArray(searchParams.limit) ? searchParams.limit[0] : searchParams.limit;
  }

  let page = rawPage ? parseInt(rawPage, 10) : defaultPage;
  if (Number.isNaN(page) || page < 1) {
    page = defaultPage;
  }

  let limit = rawLimit ? parseInt(rawLimit, 10) : defaultLimit;
  if (Number.isNaN(limit) || limit < 1) {
    limit = defaultLimit;
  } else if (limit > maxLimit) {
    limit = maxLimit;
  }

  return { page, limit };
}

/** Hosts accepted for payment checkout when no environment allowlist is configured. */
const DEFAULT_CHECKOUT_HOSTS = 'checkout.chapa.co';

/**
 * Reads and normalizes the checkout host allowlist from the environment.
 *
 * @returns {string[]} Allowed hostnames in lowercase
 */
function getAllowedCheckoutHosts(): string[] {
  const configured = process.env.NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS;
  const raw = configured && configured.trim() ? configured : DEFAULT_CHECKOUT_HOSTS;
  return raw
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Validates a checkout URL before the browser is allowed to navigate to it.
 * Rejects malformed URLs, non-https protocols, embedded credentials and hosts outside the allowlist.
 *
 * @param {string | null | undefined} url Checkout URL returned by the payment API
 * @returns {string} Absolute, normalized https URL that is safe to navigate to
 * @throws {Error} When the URL fails any of the validation rules
 */
export function assertSafeCheckoutUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string' || !url.trim()) {
    throw new Error('A valid checkout URL is required.');
  }

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    throw new Error('The checkout URL is not a valid absolute URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Only secure https checkout URLs are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('The checkout URL must not contain credentials.');
  }

  if (!getAllowedCheckoutHosts().includes(parsed.hostname.toLowerCase())) {
    throw new Error('The checkout URL host is not allowed.');
  }

  return parsed.toString();
}

