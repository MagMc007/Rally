'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { AttendeeFilters, ReportDateRange } from '../types/report.types';
import {
  parseAttendeeFilters,
  parseReportDateRange,
  serializeAttendeeFilters,
  serializeReportDateRange,
} from '../utils/reportFilters';

export interface UseReportFiltersReturn {
  dateRange: ReportDateRange;
  attendeeFilters: AttendeeFilters;
  setDateRange: (range: ReportDateRange) => void;
  setAttendeeFilters: (updates: Partial<AttendeeFilters>) => void;
}

/**
 * Reads report filters from the URL and writes updates back without scrolling.
 * The URL remains the single source of truth for every report filter.
 *
 * @returns {UseReportFiltersReturn} Parsed filters and URL update callbacks
 */
export function useReportFilters(): UseReportFiltersReturn {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const dateRange = parseReportDateRange(searchParams);
  const attendeeFilters = parseAttendeeFilters(searchParams);

  /**
   * Merges key updates into the current query string and replaces the route.
   *
   * @param {Record<string, string | number | undefined>} updates Values to set or delete
   */
  const applyUpdates = useCallback(
    (updates: Record<string, string | number | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());

      Object.entries(updates).forEach(([key, value]) => {
        if (value === undefined || value === '') {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      });

      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const setDateRange = useCallback(
    (range: ReportDateRange) => {
      applyUpdates(serializeReportDateRange(range));
    },
    [applyUpdates]
  );

  const setAttendeeFilters = useCallback(
    (updates: Partial<AttendeeFilters>) => {
      applyUpdates(serializeAttendeeFilters({ ...attendeeFilters, ...updates }));
    },
    [applyUpdates, attendeeFilters]
  );

  return { dateRange, attendeeFilters, setDateRange, setAttendeeFilters };
}
