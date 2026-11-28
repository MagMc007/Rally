import React from 'react';
import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ForbiddenState } from '@/components/shared/ForbiddenState';
import { LoadingState } from '@/components/shared/LoadingState';
import { EventStatusBadge } from '@/features/events/components/EventStatusBadge';
import { isApiError } from '@/lib/api/errors';
import { ROUTES } from '@/lib/constants/routes';
import { formatDateTimeRange } from '@/lib/utils/date';
import type { EventSummary } from '@/features/events/types/event.types';

export interface UpcomingEventsListProps {
  events: EventSummary[];
  isLoading: boolean;
  error?: unknown;
  onRetry: () => void;
  onBrowseEvents: () => void;
}

/**
 * Renders the organizer's upcoming published events and their query states.
 * Each row links to the event's organizer workspace.
 *
 * @param {UpcomingEventsListProps} props Events, query state and navigation callbacks
 * @returns {React.ReactElement} Upcoming events section
 */
export function UpcomingEventsList({
  events,
  isLoading,
  error,
  onRetry,
  onBrowseEvents,
}: UpcomingEventsListProps): React.ReactElement {
  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 font-display font-extrabold text-sm uppercase tracking-tight text-[var(--fg)]">
          <CalendarDays size={17} className="text-emerald-400" />
          Upcoming Events
        </h4>
      </div>

      {isLoading ? (
        <LoadingState variant="card" message="Loading upcoming events..." />
      ) : isApiError(error) && error.status === 403 ? (
        <ForbiddenState
          variant="inline"
          title="Events unavailable"
          message="You do not have permission to view this event list."
        />
      ) : error ? (
        <ErrorState title="Could not load upcoming events" error={error} onRetry={onRetry} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No upcoming events"
          description="Publish an event with a future start date and it will appear here."
          actionLabel="Browse my events"
          onAction={onBrowseEvents}
        />
      ) : (
        <div className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-[var(--bg)]">
          {events.map((event) => (
            <Link
              key={event.id}
              href={ROUTES.ORGANIZER.EVENT_OVERVIEW(event.id)}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-[var(--band)]/40 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-[var(--fg)]">{event.title}</span>
                  <EventStatusBadge status={event.status} size="sm" />
                </div>
                <div className="text-xs font-mono text-[var(--muted)]">
                  {formatDateTimeRange(event.startAt, event.endAt)}
                </div>
              </div>
              <span className="text-xs font-mono text-[var(--muted)]">
                {[event.venue, event.city].filter(Boolean).join(', ') || event.location}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
