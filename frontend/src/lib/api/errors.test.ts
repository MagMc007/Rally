import { describe, it, expect } from 'vitest';
import { parseApiError } from './errors';

describe('parseApiError', () => {
  it('normalizes RTK FETCH_ERROR into NETWORK_ERROR', () => {
    const result = parseApiError({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' });
    expect(result).toEqual({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Network error. Please check your connection and try again.',
    });
  });

  it('normalizes RTK TIMEOUT_ERROR into 408 TIMEOUT_ERROR', () => {
    const result = parseApiError({ status: 'TIMEOUT_ERROR', error: 'Request timed out' });
    expect(result).toEqual({
      status: 408,
      code: 'TIMEOUT_ERROR',
      message: 'The request timed out. Please try again.',
    });
  });

  it('normalizes 429 rate-limit status when no envelope body is provided', () => {
    const result = parseApiError({ status: 429 });
    expect(result).toEqual({
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests. Please slow down.',
    });
  });

  it('normalizes 5xx status when no envelope body is provided', () => {
    const result = parseApiError({ status: 503 });
    expect(result).toEqual({
      status: 503,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'A server error occurred. Please try again later.',
    });
  });

  it('unwraps structured backend error envelopes', () => {
    const result = parseApiError({
      status: 409,
      data: {
        success: false,
        error: {
          code: 'EVENT_CLOSED',
          message: 'This event is closed for new orders.',
        },
      },
    });
    expect(result).toEqual({
      status: 409,
      code: 'EVENT_CLOSED',
      message: 'This event is closed for new orders.',
      details: undefined,
    });
  });
});

