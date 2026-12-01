export interface ClientErrorContext {
  source: 'global-error' | 'route-error' | 'error-boundary' | 'api';
  digest?: string;
  componentStack?: string;
}

const SENSITIVE_PATTERN = /(token|secret|password|authorization|cookie|chapa_key)=?[^&\s]*/gi;

/**
 * Redacts potential credential substrings from error messages before logging or forwarding.
 *
 * @param {string} value Raw diagnostic message
 * @returns {string} Sanitized message safe for telemetry
 */
export function sanitizeErrorMessage(value: string): string {
  return value.replace(SENSITIVE_PATTERN, '[REDACTED]');
}

/**
 * Centralized client error reporting hook.
 * Logs redacted error details and serves as the single integration point
 * for external error monitoring providers.
 *
 * @param {unknown} error Caught runtime error or rejection reason
 * @param {ClientErrorContext} context Diagnostic context describing where the error occurred
 */
export function reportClientError(error: unknown, context: ClientErrorContext): void {
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  const message = sanitizeErrorMessage(rawMessage);

  const payload = {
    source: context.source,
    message,
    digest: context.digest,
    timestamp: new Date().toISOString(),
  };

  console.error('[Rally Client Error]', payload);
}

