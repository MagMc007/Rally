'use client';

import { useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { OrderListQuery, OrderStatus } from '../types/order.types';
import { parseOrderFilters } from '../utils/orderFilters';

/** Status tab value plus the "all" sentinel. */
export type OrderStatusFilter = 'ALL' | OrderStatus;

export interface UseOrderFiltersReturn {
  filters: OrderListQuery;
  activeStatus: OrderStatusFilter;
  setStatus: (status: OrderStatusFilter) => void;
  setPage: (page: number) => void;
}

/**
 * Rewrites URL search parameters while preserving unrelated keys and optionally resetting the page.
 *
 * @param {URLSearchParams} current Existing search parameters
 * @param {Record<string, string | number | undefined>} updates Keys to set or remove
 * @param {boolean} resetPage Whether to drop the page parameter
 * @returns {string} Serialized query string
 */
function buildOrderQuery(
  current: URLSearchParams,
  updates: Record<string, string | number | undefined>,
  resetPage: boolean
): string {
  const next = new URLSearchParams(current.toString());

  if (resetPage) {
    next.delete('page');
  }

  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined || value === '') {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
  }

  return next.toString();
}

/**
 * Keeps order-history filters and pagination in the URL so views remain shareable and reload-safe.
 *
 * @returns {UseOrderFiltersReturn} Parsed filters, active tab and URL updaters
 */
export function useOrderFilters(): UseOrderFiltersReturn {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filters = useMemo(() => parseOrderFilters(searchParams), [searchParams]);

  const setStatus = useCallback(
    (status: OrderStatusFilter) => {
      const query = buildOrderQuery(
        searchParams,
        { status: status === 'ALL' ? undefined : status },
        true
      );
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  const setPage = useCallback(
    (page: number) => {
      const query = buildOrderQuery(searchParams, { page: page > 1 ? page : undefined }, false);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  return { filters, activeStatus: filters.status ?? 'ALL', setStatus, setPage };
}
