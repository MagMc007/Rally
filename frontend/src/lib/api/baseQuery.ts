import {
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
} from '@reduxjs/toolkit/query';
import { parseApiError } from './errors';
import type { ApiError } from '@/types/api';

function isLocalDevHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    /^192\.168\.\d+\.\d+$/.test(hostname) ||
    /^10\.\d+\.\d+\.\d+$/.test(hostname)
  );
}

function resolveApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  if (typeof window === 'undefined') {
    return configured;
  }

  try {
    const parsed = new URL(configured);
    if (isLocalDevHost(parsed.hostname) && isLocalDevHost(window.location.hostname)) {
      const port = parsed.port ? `:${parsed.port}` : '';
      return `${window.location.protocol}//${window.location.hostname}${port}`;
    }
  } catch {
    // Fall back to configured URL if parsing fails
  }

  return configured;
}

const API_BASE_URL = resolveApiBaseUrl();

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: 'include',
  prepareHeaders: (headers) => {
    headers.set('Accept', 'application/json');
    return headers;
  },
});

let refreshPromise: Promise<boolean> | null = null;

function unwrapResponse(data: unknown): unknown {
  if (typeof data === 'object' && data !== null && 'success' in data) {
    const envelope = data as { success: boolean; data?: unknown; meta?: unknown };
    if (envelope.success === true) {
      if (envelope.meta !== undefined) {
        return {
          items: envelope.data,
          meta: envelope.meta,
        };
      }
      return envelope.data !== undefined ? envelope.data : envelope;
    }
  }
  return data;
}

function isAuthBypassUrl(url: string): boolean {
  return (
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/signup') ||
    url.includes('/api/auth/refresh')
  );
}

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  ApiError
> = async (args, api, extraOptions) => {
  const requestUrl = typeof args === 'string' ? args : args.url;

  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error) {
    const status = result.error.status;

    // Handle 401 Unauthorized with token refresh if not an auth endpoint
    if (status === 401 && !isAuthBypassUrl(requestUrl)) {
      if (!refreshPromise) {
        refreshPromise = (async () => {
          try {
            const refreshRes = await rawBaseQuery(
              { url: '/api/auth/refresh', method: 'POST' },
              api,
              extraOptions
            );
            return !refreshRes.error;
          } catch {
            return false;
          } finally {
            refreshPromise = null;
          }
        })();
      }

      const refreshed = await refreshPromise;

      if (refreshed) {
        // Retry original query after successful refresh
        result = await rawBaseQuery(args, api, extraOptions);
      }
      // If refresh fails, user remains unauthenticated without disruptive modal cards
    }

    if (result.error) {
      return { error: parseApiError(result.error) };
    }
  }

  return { data: unwrapResponse(result.data) };
};
