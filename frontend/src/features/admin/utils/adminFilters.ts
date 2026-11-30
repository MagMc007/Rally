import { parsePaginationParams } from '@/lib/utils/url';
import type { OrganizerVerificationStatus } from '@/features/organizer';
import type { ModerationStatus, PaymentStatus, UserRole } from '@/types/common';
import type {
  AdminApplicationFilters,
  AdminUserFilters,
  AuditFilters,
  ModerationFilters,
  ModerationTab,
  SettlementFilters,
  TransactionFilters,
} from '../types/admin.types';

const USER_ROLES = new Set<UserRole>(['USER', 'ORGANIZER', 'ADMIN']);
const VERIFICATION_STATUSES = new Set<OrganizerVerificationStatus>([
  'PENDING',
  'APPROVED',
  'REJECTED',
]);
const TRANSACTION_STATUSES = new Set<PaymentStatus>(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']);
const MODERATION_TABS = new Set<ModerationTab>(['queue', 'approved']);
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_SEARCH_LENGTH = 100;

/**
 * Normalizes a URL query string or parameter object into URLSearchParams.
 *
 * @param {URLSearchParams | string} searchParams Raw query input
 * @returns {URLSearchParams} Normalized parameter object
 */
function toSearchParams(searchParams: URLSearchParams | string): URLSearchParams {
  return typeof searchParams === 'string'
    ? new URLSearchParams(searchParams)
    : new URLSearchParams(searchParams.toString());
}

/**
 * Reads a trimmed, length-bounded search term from URL parameters.
 *
 * @param {URLSearchParams} params Normalized URL parameters
 * @returns {string | undefined} Search term, or undefined when absent or invalid
 */
function parseSearch(params: URLSearchParams): string | undefined {
  const value = params.get('search')?.trim() ?? '';
  return value.length > 0 && value.length <= MAX_SEARCH_LENGTH ? value : undefined;
}

/**
 * Reads a UUID parameter, discarding malformed values before they reach the API.
 *
 * @param {URLSearchParams} params Normalized URL parameters
 * @param {string} key Parameter name
 * @returns {string | undefined} Valid UUID or undefined
 */
function parseUuid(params: URLSearchParams, key: string): string | undefined {
  const value = params.get(key)?.trim() ?? '';
  return UUID_PATTERN.test(value) ? value : undefined;
}

/**
 * Converts one URL date value into an ISO 8601 boundary. Date-only values map to
 * the start or end of their UTC day; malformed values are discarded.
 *
 * @param {string | null} value Raw URL value
 * @param {'start' | 'end'} boundary UTC day boundary for date-only values
 * @returns {string | undefined} ISO datetime or undefined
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

  const parsed = new Date(source);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/**
 * Converts canonical URL date parameters into a validated range. A reversed
 * range is rejected in full so a contradictory filter never reaches the API.
 *
 * @param {URLSearchParams} params Normalized URL parameters
 * @returns {{ from?: string; to?: string }} Normalized date boundaries
 */
function parseDateRange(params: URLSearchParams): { from?: string; to?: string } {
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
 * Serializes a date range back to canonical URL values. Invalid and reversed
 * ranges are dropped.
 *
 * @param {{ from?: string; to?: string }} range Normalized boundaries
 * @returns {{ from?: string; to?: string }} URL-safe boundaries
 */
function serializeDateRange(range: { from?: string; to?: string }): {
  from?: string;
  to?: string;
} {
  const from = range.from && !Number.isNaN(Date.parse(range.from)) ? range.from : undefined;
  const to = range.to && !Number.isNaN(Date.parse(range.to)) ? range.to : undefined;

  if (from && to && Date.parse(to) < Date.parse(from)) {
    return {};
  }

  return {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
}

/**
 * Converts URL parameters into validated administrative user directory filters.
 *
 * @param {URLSearchParams | string} searchParams Raw URL parameters
 * @returns {AdminUserFilters} Normalized filters with default pagination
 */
export function parseAdminUserFilters(searchParams: URLSearchParams | string): AdminUserFilters {
  const params = toSearchParams(searchParams);
  const rawRole = params.get('role');
  const role = rawRole && USER_ROLES.has(rawRole as UserRole) ? (rawRole as UserRole) : undefined;
  const search = parseSearch(params);
  const { page, limit } = parsePaginationParams(params);

  return {
    ...(search ? { search } : {}),
    ...(role ? { role } : {}),
    page,
    limit,
  };
}

/**
 * Serializes user directory filters into URL query values.
 *
 * @param {AdminUserFilters} filters Normalized filters
 * @returns {Record<string, string>} Query parameters to write to the URL
 */
export function serializeAdminUserFilters(filters: AdminUserFilters): Record<string, string> {
  return {
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.role ? { role: filters.role } : {}),
    page: String(filters.page),
    limit: String(filters.limit),
  };
}

/**
 * Converts URL parameters into organizer application list filters.
 *
 * @param {URLSearchParams | string} searchParams Raw URL parameters
 * @returns {AdminApplicationFilters} Normalized filters with default pagination
 */
export function parseApplicationFilters(
  searchParams: URLSearchParams | string
): AdminApplicationFilters {
  const params = toSearchParams(searchParams);
  const rawStatus = params.get('status');
  const status =
    rawStatus && VERIFICATION_STATUSES.has(rawStatus as OrganizerVerificationStatus)
      ? (rawStatus as OrganizerVerificationStatus)
      : undefined;
  const { page, limit } = parsePaginationParams(params);

  return {
    ...(status ? { status } : {}),
    page,
    limit,
  };
}

/**
 * Serializes application filters into URL query values.
 *
 * @param {AdminApplicationFilters} filters Normalized filters
 * @returns {Record<string, string>} Query parameters to write to the URL
 */
export function serializeApplicationFilters(
  filters: AdminApplicationFilters
): Record<string, string> {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    page: String(filters.page),
    limit: String(filters.limit),
  };
}

/**
 * Converts URL parameters into moderation tab state and pagination.
 *
 * @param {URLSearchParams | string} searchParams Raw URL parameters
 * @returns {ModerationFilters} Normalized filters with default pagination
 */
export function parseModerationFilters(
  searchParams: URLSearchParams | string
): ModerationFilters {
  const params = toSearchParams(searchParams);
  const rawTab = params.get('tab');
  const tab = rawTab && MODERATION_TABS.has(rawTab as ModerationTab)
    ? (rawTab as ModerationTab)
    : 'queue';
  const { page, limit } = parsePaginationParams(params);

  return { tab, page, limit };
}

/**
 * Serializes moderation filters into URL query values.
 *
 * @param {ModerationFilters} filters Normalized filters
 * @returns {Record<string, string>} Query parameters to write to the URL
 */
export function serializeModerationFilters(filters: ModerationFilters): Record<string, string> {
  return {
    tab: filters.tab,
    page: String(filters.page),
    limit: String(filters.limit),
  };
}

/**
 * Resolves the selected moderation tab into the backend moderation status. The
 * default queue relies on the backend's own flagged/removed default.
 *
 * @param {ModerationTab} tab Active moderation tab
 * @returns {ModerationStatus | undefined} Status filter, or undefined for the queue
 */
export function resolveModerationStatus(tab: ModerationTab): ModerationStatus | undefined {
  return tab === 'approved' ? 'APPROVED' : undefined;
}

/**
 * Converts URL parameters into canonical transaction ledger filters. API-specific
 * date parameter names are applied by the query serializer.
 *
 * @param {URLSearchParams | string} searchParams Raw URL parameters
 * @returns {TransactionFilters} Normalized filters with default pagination
 */
export function parseTransactionFilters(
  searchParams: URLSearchParams | string
): TransactionFilters {
  const params = toSearchParams(searchParams);
  const rawStatus = params.get('status');
  const status =
    rawStatus && TRANSACTION_STATUSES.has(rawStatus as PaymentStatus)
      ? (rawStatus as PaymentStatus)
      : undefined;
  const search = parseSearch(params);
  const organizerId = parseUuid(params, 'organizerId');
  const { page, limit } = parsePaginationParams(params);

  return {
    ...(status ? { status } : {}),
    ...(search ? { search } : {}),
    ...(organizerId ? { organizerId } : {}),
    ...parseDateRange(params),
    page,
    limit,
  };
}

/**
 * Serializes transaction filters into canonical URL values (from/to).
 *
 * @param {TransactionFilters} filters Normalized filters
 * @returns {Record<string, string>} Query parameters to write to the URL
 */
export function serializeTransactionFilters(filters: TransactionFilters): Record<string, string> {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.organizerId ? { organizerId: filters.organizerId } : {}),
    ...serializeDateRange({ from: filters.from, to: filters.to }),
    page: String(filters.page),
    limit: String(filters.limit),
  };
}

/**
 * Maps canonical transaction filters onto the endpoint's query parameter names.
 *
 * @param {TransactionFilters} filters Normalized filters
 * @returns {Record<string, string | number>} Query parameters for the API request
 */
export function toTransactionQuery(
  filters: TransactionFilters
): Record<string, string | number> {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.organizerId ? { organizerId: filters.organizerId } : {}),
    ...(filters.from ? { startDate: filters.from } : {}),
    ...(filters.to ? { endDate: filters.to } : {}),
    page: filters.page,
    limit: filters.limit,
  };
}

/**
 * Converts URL parameters into organizer settlement filters.
 *
 * @param {URLSearchParams | string} searchParams Raw URL parameters
 * @returns {SettlementFilters} Normalized filters with default pagination
 */
export function parseSettlementFilters(
  searchParams: URLSearchParams | string
): SettlementFilters {
  const params = toSearchParams(searchParams);
  const search = parseSearch(params);
  const { page, limit } = parsePaginationParams(params);

  return {
    ...(search ? { search } : {}),
    ...parseDateRange(params),
    page,
    limit,
  };
}

/**
 * Serializes settlement filters into canonical URL values.
 *
 * @param {SettlementFilters} filters Normalized filters
 * @returns {Record<string, string>} Query parameters to write to the URL
 */
export function serializeSettlementFilters(filters: SettlementFilters): Record<string, string> {
  return {
    ...(filters.search ? { search: filters.search } : {}),
    ...serializeDateRange({ from: filters.from, to: filters.to }),
    page: String(filters.page),
    limit: String(filters.limit),
  };
}

/**
 * Converts URL parameters into audit trail filters.
 *
 * @param {URLSearchParams | string} searchParams Raw URL parameters
 * @returns {AuditFilters} Normalized filters with default pagination
 */
export function parseAuditFilters(searchParams: URLSearchParams | string): AuditFilters {
  const params = toSearchParams(searchParams);
  const userId = parseUuid(params, 'userId');
  const entityId = parseUuid(params, 'entityId');
  const action = params.get('action')?.trim() ?? '';
  const entityType = params.get('entityType')?.trim() ?? '';
  const { page, limit } = parsePaginationParams(params);

  return {
    ...(userId ? { userId } : {}),
    ...(entityId ? { entityId } : {}),
    ...(action ? { action } : {}),
    ...(entityType ? { entityType } : {}),
    ...parseDateRange(params),
    page,
    limit,
  };
}

/**
 * Serializes audit filters into URL query values.
 *
 * @param {AuditFilters} filters Normalized filters
 * @returns {Record<string, string>} Query parameters to write to the URL
 */
export function serializeAuditFilters(filters: AuditFilters): Record<string, string> {
  return {
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    ...(filters.entityType ? { entityType: filters.entityType } : {}),
    ...(filters.entityId ? { entityId: filters.entityId } : {}),
    ...serializeDateRange({ from: filters.from, to: filters.to }),
    page: String(filters.page),
    limit: String(filters.limit),
  };
}

/**
 * Applies a filter change and resets pagination unless the page was changed
 * explicitly. Keeping this pure makes URL update behaviour predictable.
 *
 * @param {T} current Current normalized filters
 * @param {Partial<T>} changes Filter values to apply
 * @returns {T} Next filters with pagination handled
 */
export function withFilterChange<T extends { page: number }>(
  current: T,
  changes: Partial<T>
): T {
  const merged = { ...current, ...changes } as T;
  return changes.page === undefined ? { ...merged, page: 1 } : merged;
}
