'use client';

import { useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ListTicketsQuery } from '../types/ticket.types';
import { parseTicketFilters } from '../utils/ticketFilters';

/** Ticket wallet tab derived from the grouped passes. */
export type TicketView = 'upcoming' | 'past';

export interface UseTicketFiltersReturn {
  filters: ListTicketsQuery;
  view: TicketView;
  setView: (view: TicketView) => void;
  setPage: (page: number) => void;
}

/**
 * Rewrites ticket URL parameters while preserving unrelated keys and optionally resetting the page.
 *
 * @param {URLSearchParams} current Existing search parameters
 * @param {Record<string, string | number | undefined>} updates Keys to set or remove
 * @param {boolean} resetPage Whether to drop the page parameter
 * @returns {string} Serialized query string
 */
function buildTicketQuery(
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
 * Keeps ticket wallet filters, tab and pagination in the URL for shareable, reload-safe views.
 *
 * @returns {UseTicketFiltersReturn} Parsed API filters, active tab and URL updaters
 */
export function useTicketFilters(): UseTicketFiltersReturn {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filters = useMemo(() => parseTicketFilters(searchParams), [searchParams]);
  const view: TicketView = searchParams.get('view') === 'past' ? 'past' : 'upcoming';

  const setView = useCallback(
    (nextView: TicketView) => {
      const query = buildTicketQuery(
        searchParams,
        { view: nextView === 'past' ? 'past' : undefined },
        true
      );
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  const setPage = useCallback(
    (page: number) => {
      const query = buildTicketQuery(searchParams, { page: page > 1 ? page : undefined }, false);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  return { filters, view, setView, setPage };
}
