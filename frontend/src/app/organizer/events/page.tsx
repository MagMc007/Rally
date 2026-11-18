'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, Calendar } from 'lucide-react';
import { OrganizerEventCard } from '@/features/events/components/OrganizerEventCard';
import { useListEventsQuery } from '@/features/events/api/eventsApi';
import { LoadingState } from '@/components/shared/LoadingState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ROUTES } from '@/lib/constants/routes';
import type { EventStatus } from '@/types/common';

const STATUS_TABS: Array<{ label: string; value: 'ALL' | EventStatus }> = [
  { label: 'ALL EVENTS', value: 'ALL' },
  { label: 'DRAFT', value: 'DRAFT' },
  { label: 'PUBLISHED', value: 'PUBLISHED' },
  { label: 'CLOSED', value: 'CLOSED' },
  { label: 'COMPLETED', value: 'COMPLETED' },
];

/**
 * Inner component reading search parameters and dispatching query.
 */
function OrganizerEventsContent(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentStatusParam = searchParams.get('status')?.toUpperCase() || 'ALL';
  const activeStatus = STATUS_TABS.some((t) => t.value === currentStatusParam)
    ? (currentStatusParam as 'ALL' | EventStatus)
    : 'ALL';

  const { data, isLoading, isError, refetch } = useListEventsQuery({
    mine: true,
    status: activeStatus !== 'ALL' ? activeStatus : undefined,
  });

  const handleStatusChange = (status: 'ALL' | EventStatus) => {
    const params = new URLSearchParams(searchParams.toString());
    if (status === 'ALL') {
      params.delete('status');
    } else {
      params.set('status', status.toLowerCase());
    }
    router.push(`/organizer/events${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const events = data?.items || [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--line)]">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            Event Management
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-1">
            My Events
          </h1>
          <p className="text-sm text-[var(--muted)] mt-2 max-w-xl">
            Publish new shows, track sales in real-time, edit event descriptions, and monitor gate
            admissions.
          </p>
        </div>

        <Link
          href={ROUTES.ORGANIZER.CREATE_EVENT}
          className="px-5 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all flex items-center gap-2 self-start sm:self-auto shadow-lg"
        >
          <Plus size={15} />
          <span>Publish New Event</span>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {STATUS_TABS.map((tab) => {
          const isActive = activeStatus === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => handleStatusChange(tab.value)}
              className={`px-4 py-2 rounded-full font-mono text-xs uppercase font-bold tracking-wider transition-all shrink-0 ${
                isActive
                  ? 'bg-[var(--fg)] text-[var(--bg)] shadow-md'
                  : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)] hover:text-[var(--fg)] hover:border-[var(--fg)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content State Handling */}
      {isLoading ? (
        <div className="py-12">
          <LoadingState message="Loading your events portfolio..." />
        </div>
      ) : isError ? (
        <ErrorState
          title="Failed to Load Events"
          error="Could not retrieve your event portfolio from the server. Please try again."
          onRetry={() => {
            refetch();
          }}
        />
      ) : events.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-[var(--surface)] border border-dashed border-[var(--line)] space-y-4">
          <div className="w-12 h-12 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center mx-auto text-[var(--muted)]">
            <Calendar size={20} />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold uppercase tracking-tight text-[var(--fg)]">
              {activeStatus === 'ALL'
                ? 'No Events Created Yet'
                : `No Events with Status "${activeStatus}"`}
            </h3>
            <p className="text-xs text-[var(--muted)] max-w-sm mx-auto font-mono">
              {activeStatus === 'ALL'
                ? 'Create a new draft event, configure ticket tiers, and publish it to the public catalog.'
                : 'Try changing your filter tab to view all events in your portfolio.'}
            </p>
          </div>

          {activeStatus === 'ALL' ? (
            <Link
              href={ROUTES.ORGANIZER.CREATE_EVENT}
              className="px-5 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] inline-flex items-center gap-1.5 transition-all shadow-md"
            >
              <Plus size={14} />
              <span>Create First Event</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => handleStatusChange('ALL')}
              className="px-4 py-2 rounded-full border border-[var(--line)] bg-[var(--bg)] font-mono text-xs uppercase text-[var(--muted)] hover:text-[var(--fg)] transition-all"
            >
              Clear Filter
            </button>
          )}
        </div>
      ) : (
        /* Events Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <OrganizerEventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Organizer Events portfolio management route page.
 * Wrapped in a Suspense boundary for useSearchParams static prerendering compliance.
 *
 * @returns {React.ReactElement} Organizer events page
 */
export default function OrganizerEventsPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Initializing events portfolio..." />}>
      <OrganizerEventsContent />
    </Suspense>
  );
}
