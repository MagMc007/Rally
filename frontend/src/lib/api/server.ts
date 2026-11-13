import { cookies } from 'next/headers';
import type { ApiError, ApiErrorPayload, PaginationMeta } from '@/types/api';
import { parseApiError } from './errors';

const SERVER_API_BASE_URL =
  process.env.API_URL_INTERNAL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:5000';

export interface ServerFetchOptions extends Omit<RequestInit, 'next'> {
  revalidate?: number | false;
  tags?: string[];
  forwardCookies?: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

/**
 * Server-side data fetcher for Next.js App Router Server Components.
 * Supports Next.js cache revalidation, cache tags, cookie forwarding, and envelope unwrapping.
 * Throws an ApiError on failure, enabling Next.js error.tsx boundary handling.
 */
export async function serverFetch<T>(
  path: string,
  options: ServerFetchOptions = {}
): Promise<T> {
  const {
    revalidate,
    tags,
    forwardCookies = true,
    headers: customHeaders = {},
    ...fetchOptions
  } = options;

  const url = path.startsWith('http')
    ? path
    : `${SERVER_API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const headers = new Headers(customHeaders);
  headers.set('Accept', 'application/json');

  if (forwardCookies) {
    try {
      const cookieStore = await cookies();
      const cookieHeader = cookieStore.toString();
      if (cookieHeader) {
        headers.set('Cookie', cookieHeader);
      }
    } catch {
      // cookies() is inaccessible during static pre-rendering
    }
  }

  const nextOptions: { revalidate?: number | false; tags?: string[] } = {};
  if (revalidate !== undefined) {
    nextOptions.revalidate = revalidate;
  }
  if (tags && tags.length > 0) {
    nextOptions.tags = tags;
  }

  const response = await fetch(url, {
    ...fetchOptions,
    headers,
    next: Object.keys(nextOptions).length > 0 ? nextOptions : undefined,
  });

  if (!response.ok) {
    let errorPayload: unknown;
    try {
      errorPayload = await response.json();
    } catch {
      errorPayload = { message: response.statusText };
    }

    const apiError = parseApiError({
      status: response.status,
      data: errorPayload as ApiErrorPayload,
    });

    throw apiError;
  }

  const json = await response.json();

  if (json && typeof json === 'object' && 'success' in json) {
    if (json.success === true) {
      if ('meta' in json && json.meta !== undefined) {
        return {
          items: json.data,
          meta: json.meta,
        } as T;
      }
      return (json.data !== undefined ? json.data : json) as T;
    }
  }

  return json as T;
}

/**
 * Safe server-side fetcher that returns a result object instead of throwing.
 */
export async function serverFetchSafe<T>(
  path: string,
  options: ServerFetchOptions = {}
): Promise<{ data: T | null; error: ApiError | null }> {
  try {
    const data = await serverFetch<T>(path, options);
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: parseApiError(err),
    };
  }
}

