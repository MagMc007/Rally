'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { ForbiddenState } from '@/components/shared/ForbiddenState';
import { LoadingState } from '@/components/shared/LoadingState';
import { EventStatusBadge } from '@/features/events/components/EventStatusBadge';
import { isApiError } from '@/lib/api/errors';
import { formatDateTimeRange } from '@/lib/utils/date';
import { useGetEventSalesQuery } from '../api/organizerApi';
import { useReportFilters } from '../hooks/useReportFilters';
import { parseReportDateRange } from '../utils/reportFilters';
import { SalesSummary } from './SalesSummary';
import { SalesTierTable } from './SalesTierTable';

export interface EventSalesViewProps {
  eventId: string;
}

/**
 * Composes the per-event sales report: backend revenue figures, a URL-backed
 * date range and the per-tier breakdown. No money is recomputed in the browser.
 *
 * @param {EventSalesViewProps} props Component properties containing the event id
 * @returns {React.ReactElement} Event sales report view
 */
export function EventSalesView({ eventId }: EventSalesViewProps): React.ReactElement {
  const { dateRange, setDateRange } = useReportFilters();

  const {
    data: sales,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetEventSalesQuery({ eventId, ...dateRange }, { skip: !eventId });

  /**
   * Applies a date input change through the shared URL filter parser.
   *
   * @param {'from' | 'to'} key Boundary being changed
   * @param {string} value Date input value in YYYY-MM-DD form
   */
  const handleDateChange = (key: 'from' | 'to', value: string) => {
    const params = new URLSearchParams();
    if (dateRange.from) params.set('from', dateRange.from);
    if (dateRange.to) params.set('to', dateRange.to);
    if (value) params.set(key, value);
    else params.delete(key);

    setDateRange(parseReportDateRange(params));
  };

  const header = (
    <PageHeader
      title="Sales Report"
      kicker="Organizer Reports"
      description={
        sales
          ? `${sales.event.title} · ${formatDateTimeRange(sales.event.startAt, sales.event.endAt)}`
          : 'Revenue and ticket sales for this event.'
      }
      variant="organizer"
      actions={sales ? <EventStatusBadge status={sales.event.status} /> : undefined}
    />
  );

  if (isError) {
    return (
      <div>
        {header}
        {isApiError(error) && error.status === 403 ? (
          <ForbiddenState
            variant="inline"
            title="Sales report unavailable"
            message="You do not have permission to view this event's sales report."
          />
        ) : (
          <ErrorState
            title={isApiError(error) && error.status === 404 ? 'Event not found' : 'Could not load the sales report'}
            error={error}
            onRetry={
              isApiError(error) && error.status === 404
                ? undefined
                : () => {
                    refetch();
                  }
            }
          />
        )}
      </div>
    );
  }

  if (isLoading || !sales) {
    return (
      <div>
        {header}
        <LoadingState variant="card" message="Loading sales report..." />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {header}
      <SalesSummary revenue={sales.revenue} />

      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="space-y-1.5">
          <label
            htmlFor="sales-date-from"
            className="block font-mono text-xs uppercase tracking-wider text-[var(--muted)]"
          >
            From
          </label>
          <Input
            id="sales-date-from"
            type="date"
            value={dateRange.from?.slice(0, 10) ?? ''}
            onChange={(event) => {
              handleDateChange('from', event.target.value);
            }}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="sales-date-to"
            className="block font-mono text-xs uppercase tracking-wider text-[var(--muted)]"
          >
            To
          </label>
          <Input
            id="sales-date-to"
            type="date"
            value={dateRange.to?.slice(0, 10) ?? ''}
            onChange={(event) => {
              handleDateChange('to', event.target.value);
            }}
          />
        </div>
        {(dateRange.from || dateRange.to) && (
          <button
            type="button"
            onClick={() => {
              setDateRange({});
            }}
            className="px-4 py-2 rounded-full border border-[var(--line)] bg-[var(--bg)] font-mono text-xs uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)] transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      <SalesTierTable tiers={sales.ticketTiers} />
    </div>
  );
}
