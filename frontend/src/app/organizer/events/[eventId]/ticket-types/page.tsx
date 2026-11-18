'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ExternalLink, Calendar, MapPin } from 'lucide-react';
import { useGetEventQuery } from '@/features/events/api/eventsApi';
import { useListTicketTypesQuery } from '@/features/tickets/api/ticketsApi';
import { EventStatusBadge } from '@/features/events/components/EventStatusBadge';
import { TicketTypeList } from '@/features/tickets/components/TicketTypeList';
import { LoadingState } from '@/components/shared/LoadingState';
import { ErrorState } from '@/components/shared/ErrorState';
import { formatDateTimeRange } from '@/lib/utils/date';
import { ROUTES } from '@/lib/constants/routes';

/**
 * Dedicated ticket tiers management screen for an event.
 * Provides full inventory allocation, tier creation, capacity updating,
 * and deletion guards for sold tickets.
 *
 * @returns {React.ReactElement} Ticket tiers administration view
 */
export default function EventTicketTypesPage(): React.ReactElement {
  const params = useParams();
  const eventId = params.eventId as string;

  const {
    data: event,
    isLoading: isEventLoading,
    isError: isEventError,
    refetch: refetchEvent,
  } = useGetEventQuery(eventId, { skip: !eventId });

  const {
    data: ticketTypes = [],
    isLoading: isTiersLoading,
  } = useListTicketTypesQuery(eventId, { skip: !eventId });

  if (isEventLoading || isTiersLoading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading ticket tiers and inventory..." />
      </div>
    );
  }

  if (isEventError || !event) {
    return (
      <ErrorState
        title="Event Not Found"
        error="Could not find the requested event, or you do not have permission to manage its ticket tiers."
        onRetry={() => {
          refetchEvent();
        }}
      />
    );
  }

  const locationLabel = [event.venue, event.city].filter(Boolean).join(', ') || event.location;
  const isCompleted = event.status === 'COMPLETED';

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Top Header & Breadcrumb */}
      <div className="pb-6 border-b border-[var(--line)]">
        <Link
          href={ROUTES.ORGANIZER.EVENT_OVERVIEW(eventId)}
          className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] mb-3 transition-colors"
        >
          <ArrowLeft size={13} />
          <span>Back to Event Overview</span>
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
                {event.title}
              </h1>
              <EventStatusBadge status={event.status} size="sm" />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[var(--muted)] pt-1">
              <span className="flex items-center gap-1.5">
                <Calendar size={13} className="text-amber-400" />
                {formatDateTimeRange(event.startAt, event.endAt)}
              </span>
              {locationLabel && (
                <span className="flex items-center gap-1.5">
                  <MapPin size={13} className="text-emerald-400" />
                  {locationLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <Link
              href={ROUTES.EVENT_DETAIL(eventId)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-full border border-[var(--line)] text-xs font-mono uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)] transition-colors inline-flex items-center gap-1.5"
            >
              <ExternalLink size={12} />
              <span>Public Page</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Ticket Tier Collection Manager */}
      <TicketTypeList
        eventId={eventId}
        ticketTypes={ticketTypes}
        isLocked={isCompleted}
      />
    </div>
  );
}
