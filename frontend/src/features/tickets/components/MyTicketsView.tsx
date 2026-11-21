'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { Ticket as TicketIcon } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingState,
  Pagination,
} from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import type { ApiError, PaginationMeta } from '@/types/api';
import { useListTicketsQuery } from '../api/ticketsApi';
import { useTicketFilters, type TicketView } from '../hooks/useTicketFilters';
import { groupTickets } from '../utils/groupTickets';
import { TicketCard } from './TicketCard';

const VIEW_TABS: Array<{ label: string; value: TicketView }> = [
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'Past', value: 'past' },
];

/**
 * Attendee ticket wallet with URL-driven filters and event-grouped passes.
 *
 * @returns {React.ReactElement} Ticket wallet view
 */
export function MyTicketsView(): React.ReactElement {
  const router = useRouter();
  const { filters, view, setView, setPage } = useTicketFilters();
  const { data, isLoading, isFetching, error, refetch } = useListTicketsQuery(filters, {
    refetchOnFocus: true,
  });

  const apiError = error as ApiError | undefined;

  if (apiError?.status === 403) {
    return (
      <ForbiddenState
        variant="inline"
        title="Tickets are private"
        message="Only the account that purchased a ticket can view its pass."
      />
    );
  }

  if (apiError?.status === 404) {
    notFound();
  }

  const grouped = groupTickets(data?.items ?? []);
  const groups = view === 'upcoming' ? grouped.upcoming : grouped.past;
  const ticketCount = (view === 'upcoming' ? grouped.upcoming : grouped.past).reduce(
    (total, group) => total + group.tickets.length,
    0
  );
  const paginationMeta: PaginationMeta | undefined = data
    ? {
        ...data.meta,
        hasNext: Boolean(data.meta.hasNext),
        hasPrev: Boolean(data.meta.hasPrev),
      }
    : undefined;

  return (
    <div className="attendee-page-body">
      <div className="attendee-wrap">
        <header className="attendee-header-block">
          <div className="attendee-kicker">
            <span className="attendee-kicker-bar" />
            <span className="attendee-kicker-text">My tickets</span>
          </div>
          <h1 className="attendee-hero-title">Your tickets.</h1>
        </header>

        <div className="mb-7 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {VIEW_TABS.map((tab) => {
            const isActive = view === tab.value;
            const count =
              tab.value === 'upcoming'
                ? grouped.upcoming.reduce((total, group) => total + group.tickets.length, 0)
                : grouped.past.reduce((total, group) => total + group.tickets.length, 0);

            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setView(tab.value)}
                aria-pressed={isActive}
                className={`shrink-0 rounded-full border px-5 py-2 font-mono text-[0.72rem] font-bold uppercase tracking-wider transition-colors ${
                  isActive
                    ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <LoadingState variant="card" message="Loading your tickets..." />
        ) : error && !data ? (
          <ErrorState
            title="Could not load your tickets"
            error={apiError}
            onRetry={() => {
              void refetch();
            }}
            isRetrying={isFetching}
          />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={TicketIcon}
            title="No tickets yet"
            description={`You don't have any ${view} tickets yet. Explore upcoming events to find your next experience.`}
            actionLabel="Browse events"
            onAction={() => {
              router.push(ROUTES.EXPLORE);
            }}
          />
        ) : (
          <div className="space-y-3">
            <span className="sr-only" aria-live="polite">
              {ticketCount} {view} tickets
            </span>
            {groups.map((group) => (
              <TicketCard key={group.eventId} group={group} />
            ))}
            {paginationMeta && <Pagination meta={paginationMeta} onPageChange={setPage} />}
          </div>
        )}
      </div>
    </div>
  );
}
