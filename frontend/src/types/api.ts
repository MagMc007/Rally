/**
 * Standard API response envelope and contract definitions.
 * Synchronized with the backend Express API specification.
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

/**
 * Pagination metadata carried by list responses.
 * The navigation flags are optional because some list endpoints historically omit them;
 * consumers must treat a missing flag as "no navigation in that direction".
 */
export interface ListPaginationMeta extends Omit<PaginationMeta, 'hasNext' | 'hasPrev'> {
  hasNext?: boolean;
  hasPrev?: boolean;
}

/**
 * List payload after the base query unwraps the standard `{ data, meta }` envelope.
 */
export interface ListResponse<T> {
  items: T[];
  meta: ListPaginationMeta;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
  message?: string;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export type ApiResponse<T> = ApiSuccessEnvelope<T> | ApiErrorPayload;

export interface ApiError {
  status: number;
  code: string;
  message: string;
  details?: ApiErrorDetail[];
}

export interface HealthData {
  status: string;
  timestamp: string;
  database?: string | { status: string; latency?: string };
  uptime?: number;
}

