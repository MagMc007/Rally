import { parsePaginationParams } from '@/lib/utils/url';
import type { OrderListQuery, OrderStatus } from '../types/order.types';

const ORDER_STATUSES = new Set<OrderStatus>(['PENDING', 'PAID', 'CANCELLED', 'REFUNDED']);

/**
 * Converts URL search parameters into a validated order history query.
 * Unsupported status values are dropped so invalid filters never reach the API.
 *
 * @param {URLSearchParams | string} searchParams Raw search parameters
 * @returns {OrderListQuery} Normalized filters with default pagination
 */
export function parseOrderFilters(searchParams: URLSearchParams | string): OrderListQuery {
  const params = new URLSearchParams(
    typeof searchParams === 'string' ? searchParams : searchParams.toString()
  );

  const rawStatus = params.get('status');
  const status =
    rawStatus && ORDER_STATUSES.has(rawStatus as OrderStatus)
      ? (rawStatus as OrderStatus)
      : undefined;

  const { page, limit } = parsePaginationParams(params);

  return { status, page, limit };
}
