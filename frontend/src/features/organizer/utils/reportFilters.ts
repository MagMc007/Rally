import { normalizeDateTimeInput } from '@/features/events';
import { parsePaginationParams } from '@/lib/utils/url';
import type {
  AttendeeFilters,
  AttendeeStatusFilter,
  ReportDateRange,
} from '../types/report.types';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ATTENDEE_STATUSES = new Set<AttendeeStatusFilter>(['VALID', 'USED']);
const MAX_SEARCH_LENGTH = 100;

/**
 * Normalizes supported URL parameter inputs into a reusable parameter object.
 *
 * @param {URLSearchParams | string} searchParams Raw query string or parameter object
 * @returns {URLSearchParams} Normalized parameter object
 */
function toSearchParams(searchParams: URLSearchParams | string): URLSearchParams {
  return typeof searchParams === 'string'
    ? new URLSearchParams(searchParams)
    : new URLSearchParams(searchParams.toString());
}

/**
 * Verifies that a value is a fully normalized ISO 8601 datetime.
 *
 * @param {string} value Candidate datetime string
 * @returns {boolean} True when the value parses to its own ISO representation
 */
function isIsoDateTime(value: string): boolean {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString() === value;
}

/**
 * Normalizes one URL date value into an ISO 8601 boundary. Date-only values map
 * to the start or end of their UTC day; existing ISO values are reused through
 * the shared event input helper.
 *
 * @param {string | null} value Raw URL value
 * @param {'start' | 'end'} boundary UTC day boundary used for date-only values
 * @returns {string | undefined} ISO datetime, or undefined for invalid input
 */
function normalizeBoundary(
  value: string | null,
  boundary: 'start' | 'end'
): string | undefined {
  if (!value) return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const source = DATE_ONLY_PATTERN.test(trimmed)
    ? `${trimmed}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}Z`
    : trimmed;

  const normalized = normalizeDateTimeInput(source);
  return isIsoDateTime(normalized) ? normalized : undefined;
}

/**
 * Converts URL search parameters into validated ISO report boundaries.
 * Invalid values are discarded, and a reversed range is rejected in full so a
 * contradictory filter never reaches the API.
 *
 * @param {URLSearchParams | string} searchParams Raw URL search parameters
 * @returns {ReportDateRange} Normalized from/to boundaries
 */
export function parseReportDateRange(searchParams: URLSearchParams | string): ReportDateRange {
  const params = toSearchParams(searchParams);
  const from = normalizeBoundary(params.get('from'), 'start');
  const to = normalizeBoundary(params.get('to'), 'end');

  if (from && to && Date.parse(to) < Date.parse(from)) {
    return {};
  }

  return {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
}

/**
 * Serializes report boundaries into URL-safe ISO values. Values that fail ISO
 * validation or form a reversed range are dropped.
 *
 * @param {ReportDateRange} range Normalized report boundaries
 * @returns {{ from?: string; to?: string }} Query parameters to write to the URL
 */
export function serializeReportDateRange(
  range: ReportDateRange
): { from?: string; to?: string } {
  const from = range.from && isIsoDateTime(range.from) ? range.from : undefined;
  const to = range.to && isIsoDateTime(range.to) ? range.to : undefined;

  if (from && to && Date.parse(to) < Date.parse(from)) {
    return {};
  }

  return {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
}

/**
 * Converts URL search parameters into a validated attendee report query.
 * Only VALID and USED statuses are exposed; all other statuses are discarded.
 *
 * @param {URLSearchParams | string} searchParams Raw URL search parameters
 * @returns {AttendeeFilters} Normalized filters with default pagination
 */
export function parseAttendeeFilters(searchParams: URLSearchParams | string): AttendeeFilters {
  const params = toSearchParams(searchParams);

  const rawSearch = params.get('search')?.trim() ?? '';
  const search =
    rawSearch.length > 0 && rawSearch.length <= MAX_SEARCH_LENGTH ? rawSearch : undefined;

  const rawStatus = params.get('status');
  const status =
    rawStatus && ATTENDEE_STATUSES.has(rawStatus as AttendeeStatusFilter)
      ? (rawStatus as AttendeeStatusFilter)
      : undefined;

  const { page, limit } = parsePaginationParams(params);

  return {
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    page,
    limit,
  };
}

/**
 * Serializes attendee filters into URL query values.
 *
 * @param {AttendeeFilters} filters Normalized attendee filters
 * @returns {Record<string, string>} Query parameters to write to the URL
 */
export function serializeAttendeeFilters(filters: AttendeeFilters): Record<string, string> {
  const query: Record<string, string> = {
    page: String(filters.page),
    limit: String(filters.limit),
  };

  if (filters.search) {
    query.search = filters.search;
  }
  if (filters.status && ATTENDEE_STATUSES.has(filters.status)) {
    query.status = filters.status;
  }

  return query;
}
