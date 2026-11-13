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

