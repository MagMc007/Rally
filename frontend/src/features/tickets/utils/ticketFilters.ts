import { parsePaginationParams } from '@/lib/utils/url';
import type { ListTicketsQuery, TicketStatus } from '../types/ticket.types';

const TICKET_STATUSES = new Set<TicketStatus>(['VALID', 'USED', 'CANCELLED']);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Converts URL search parameters into a validated ticket history query.
 * Invalid status and event identifiers are dropped so the API never receives a malformed filter.
 *
 * @param {URLSearchParams | string} searchParams Raw search parameters
 * @returns {ListTicketsQuery} Normalized filters with default pagination
 */
export function parseTicketFilters(searchParams: URLSearchParams | string): ListTicketsQuery {
  const params = new URLSearchParams(
    typeof searchParams === 'string' ? searchParams : searchParams.toString()
  );

  const rawStatus = params.get('status');
  const status =
    rawStatus && TICKET_STATUSES.has(rawStatus as TicketStatus)
      ? (rawStatus as TicketStatus)
      : undefined;

  const rawEventId = params.get('eventId');
  const eventId = rawEventId && UUID_PATTERN.test(rawEventId) ? rawEventId : undefined;

  const { page, limit } = parsePaginationParams(params);

  return { status, eventId, page, limit };
}
