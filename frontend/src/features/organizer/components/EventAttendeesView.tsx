'use client';

import React from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { SearchInput } from '@/components/shared/SearchInput';
import { ErrorState } from '@/components/shared/ErrorState';
import { ForbiddenState } from '@/components/shared/ForbiddenState';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { isApiError } from '@/lib/api/errors';
import { useGetEventAttendeesQuery } from '../api/organizerApi';
import { useReportFilters } from '../hooks/useReportFilters';
import type { AttendeeStatusFilter } from '../types/report.types';
import { AttendeeTable } from './AttendeeTable';
import { ExportButton } from './ExportButton';

export interface EventAttendeesViewProps {
  eventId: string;
}

/**
 * Composes the attendee roster: URL-backed search and status filters, a
 * paginated table and the CSV export action using the same filters.
 *
 * @param {EventAttendeesViewProps} props Component properties containing the event id
 * @returns {React.ReactElement} Event attendees view
 */
export function EventAttendeesView({ eventId }: EventAttendeesViewProps): React.ReactElement {
  const { attendeeFilters, setAttendeeFilters } = useReportFilters();

  const {
    data: roster,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetEventAttendeesQuery({ eventId, ...attendeeFilters }, { skip: !eventId });

  const header = (
    <PageHeader
      title="Attendees"
      kicker="Organizer Reports"
      description="Issued tickets, check-in status and roster export."
      variant="organizer"
    />
  );

  if (isError) {
    return (
      <div>
        {header}
        {isApiError(error) && error.status === 403 ? (
          <ForbiddenState
            variant="inline"
            title="Attendee list unavailable"
            message="You do not have permission to view this event's attendees."
          />
        ) : (
          <ErrorState
            title={isApiError(error) && error.status === 404 ? 'Event not found' : 'Could not load attendees'}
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

  return (
    <div className="space-y-8">
      {header}

      <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
        <div className="space-y-1.5">
          <label
            htmlFor="attendee-search"
            className="block font-mono text-xs uppercase tracking-wider text-[var(--muted)]"
          >
            Search
          </label>
          <SearchInput
            id="attendee-search"
            value={attendeeFilters.search ?? ''}
            onChange={(search) => {
              setAttendeeFilters({ search: search || undefined, page: 1 });
            }}
            placeholder="Name, username or ticket code"
            debounceMs={300}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="attendee-status"
            className="block font-mono text-xs uppercase tracking-wider text-[var(--muted)]"
          >
            Status
          </label>
          <Select
            value={attendeeFilters.status ?? 'ALL'}
            onValueChange={(value) => {
              setAttendeeFilters({
                status: value === 'ALL' ? undefined : (value as AttendeeStatusFilter),
                page: 1,
              });
            }}
          >
            <SelectTrigger id="attendee-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="VALID">Valid</SelectItem>
              <SelectItem value="USED">Checked In</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
          {isLoading ? 'Loading roster...' : `${roster?.meta.total ?? 0} ticket holders`}
        </p>
        <ExportButton
          eventId={eventId}
          filters={{ search: attendeeFilters.search, status: attendeeFilters.status }}
        />
      </div>

      <AttendeeTable rows={roster?.items ?? []} isLoading={isLoading} />
      {roster ? (
        <Pagination
          meta={roster.meta}
          onPageChange={(page) => {
            setAttendeeFilters({ page });
          }}
        />
      ) : null}
    </div>
  );
}
