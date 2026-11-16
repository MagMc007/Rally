'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import type { EventCategory, EventStatus } from '@/types/common';
import type { EventListQuery } from '../types/event.types';

export interface UseEventFiltersReturn {
  filters: EventListQuery;
  searchInputValue: string;
  hasActiveFilters: boolean;
  setSearch: (value: string) => void;
  setCategory: (category: EventCategory | 'ALL') => void;
  setCity: (city: string | undefined) => void;
  setVenue: (venue: string | undefined) => void;
  setDateRange: (startDate?: string, endDate?: string) => void;
  setStatus: (status?: EventStatus) => void;
  setWhen: (when: string | undefined) => void;
  setPrice: (price: string | undefined) => void;
  setSort: (sort: string | undefined) => void;
  setPage: (page: number) => void;
  clearFilters: () => void;
}

/**
 * Serializes updated filter keys into an encoded query string while automatically handling
 * pagination resetting, empty field cleanup, and 'ALL' sentinel removal.
 *
 * @param {URLSearchParams | string} currentParams Existing URL parameters
 * @param {Record<string, string | number | undefined | null>} updates Map of updated filter keys
 * @param {boolean} [resetPage=true] Whether to reset page parameter
 * @returns {string} Serialized query string
 */
export function buildEventFilterParams(
  currentParams: URLSearchParams | string,
  updates: Record<string, string | number | undefined | null>,
  resetPage = true
): string {
  const nextParams = new URLSearchParams(
    typeof currentParams === 'string' ? currentParams : currentParams.toString()
  );

  if (resetPage) {
    nextParams.delete('page');
  }

  Object.entries(updates).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 'ALL') {
      nextParams.delete(key);
    } else {
      nextParams.set(key, String(value));
    }
  });

  return nextParams.toString();
}

/**
 * Normalizes raw URL search parameters into a strongly-typed EventListQuery object.
 *
 * @param {URLSearchParams | string} searchParams Raw search parameters
 * @returns {EventListQuery} Strongly typed query object
 */
export function parseEventFilters(searchParams: URLSearchParams | string): EventListQuery {
  const params = new URLSearchParams(
    typeof searchParams === 'string' ? searchParams : searchParams.toString()
  );

  const search = params.get('search') || undefined;
  const category = (params.get('category') as EventCategory) || undefined;
  const city = params.get('city') || undefined;
  const venue = params.get('venue') || undefined;
  const location = params.get('location') || undefined;
  const startDate = params.get('startDate') || undefined;
  const endDate = params.get('endDate') || undefined;
  const status = (params.get('status') as EventStatus) || undefined;
  const when = params.get('when') || undefined;
  const price = params.get('price') || undefined;
  const sort = params.get('sort') || undefined;
  const page = Number(params.get('page')) || 1;
  const limit = Number(params.get('limit')) || 20;

  return {
    search,
    category,
    city,
    venue,
    location,
    startDate,
    endDate,
    status,
    when,
    price,
    sort,
    page,
    limit,
  };
}

/**
 * Manages event discovery filter state synchronized bidirectionally with URL search parameters.
 * Debounces search input changes and automatically resets pagination on filter modifications.
 *
 * @param {number} [debounceMs=300] Debounce delay for text search input
 * @returns {UseEventFiltersReturn} Filter state, local input bindings, and updater actions
 */
export function useEventFilters(debounceMs = 300): UseEventFiltersReturn {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const parsed = useMemo(() => parseEventFilters(searchParams), [searchParams]);
  const [searchInputValue, setSearchInputValue] = useState<string>(parsed.search || '');
  const [prevSearch, setPrevSearch] = useState<string | undefined>(parsed.search);
  const isInitialMount = useRef(true);

  // Synchronize local input state without triggering setState inside an effect
  if (parsed.search !== prevSearch) {
    setPrevSearch(parsed.search);
    setSearchInputValue(parsed.search || '');
  }

  const updateUrlParams = useCallback(
    (updates: Record<string, string | number | undefined | null>, resetPage = true) => {
      const queryString = buildEventFilterParams(searchParams, updates, resetPage);
      const targetUrl = queryString ? `${pathname}?${queryString}` : pathname;
      router.replace(targetUrl, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  // Debounced effect for text search query string synchronization
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    const timer = setTimeout(() => {
      if ((searchInputValue.trim() || undefined) !== parsed.search) {
        updateUrlParams({ search: searchInputValue.trim() || undefined }, true);
      }
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [searchInputValue, parsed.search, debounceMs, updateUrlParams]);

  const setSearch = useCallback((val: string) => {
    setSearchInputValue(val);
  }, []);

  const setCategory = useCallback(
    (category: EventCategory | 'ALL') => {
      updateUrlParams({ category: category === 'ALL' ? undefined : category }, true);
    },
    [updateUrlParams]
  );

  const setCity = useCallback(
    (city: string | undefined) => {
      updateUrlParams({ city }, true);
    },
    [updateUrlParams]
  );

  const setVenue = useCallback(
    (venue: string | undefined) => {
      updateUrlParams({ venue }, true);
    },
    [updateUrlParams]
  );

  const setDateRange = useCallback(
    (startDate?: string, endDate?: string) => {
      updateUrlParams({ startDate, endDate }, true);
    },
    [updateUrlParams]
  );

  const setStatus = useCallback(
    (status?: EventStatus) => {
      updateUrlParams({ status }, true);
    },
    [updateUrlParams]
  );

  const setWhen = useCallback(
    (when: string | undefined) => {
      updateUrlParams({ when: when === 'Any date' ? undefined : when }, true);
    },
    [updateUrlParams]
  );

  const setPrice = useCallback(
    (price: string | undefined) => {
      updateUrlParams({ price: price === 'Any price' ? undefined : price }, true);
    },
    [updateUrlParams]
  );

  const setSort = useCallback(
    (sort: string | undefined) => {
      updateUrlParams({ sort: sort === 'Soonest' ? undefined : sort }, false);
    },
    [updateUrlParams]
  );

  const setPage = useCallback(
    (page: number) => {
      updateUrlParams({ page: page > 1 ? page : undefined }, false);
    },
    [updateUrlParams]
  );

  const clearFilters = useCallback(() => {
    setSearchInputValue('');
    router.replace(pathname, { scroll: false });
  }, [pathname, router]);

  const hasActiveFilters = useMemo(() => {
    return Boolean(
      parsed.search ||
        parsed.category ||
        parsed.city ||
        parsed.venue ||
        parsed.location ||
        parsed.startDate ||
        parsed.endDate ||
        parsed.status ||
        parsed.when ||
        parsed.price ||
        parsed.sort ||
        Boolean(parsed.page && parsed.page > 1)
    );
  }, [parsed]);

  return {
    filters: parsed,
    searchInputValue,
    hasActiveFilters,
    setSearch,
    setCategory,
    setCity,
    setVenue,
    setDateRange,
    setStatus,
    setWhen,
    setPrice,
    setSort,
    setPage,
    clearFilters,
  };
}
