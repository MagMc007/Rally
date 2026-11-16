import React from 'react';
import type { Metadata } from 'next';
import { serverFetch, type PaginatedResult } from '@/lib/api/server';
import { EventFilters } from '@/features/events/components/EventFilters';
import { EventList } from '@/features/events/components/EventList';
import { EventPagination } from '@/features/events/components/EventPagination';
import type { EventSummary } from '@/features/events/types';

export const metadata: Metadata = {
  title: 'Discover Events in Ethiopia — Rally',
  description:
    'Browse live sessions, tech summits, concerts, and cultural nights across Addis Ababa. Pay securely with Chapa in Ethiopian Birr.',
};

export interface EventsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

/**
 * Server Component delivering the public event discovery catalog with SEO metadata,
 * server-side data fetching with 60s cache revalidation, and URL filter synchronization.
 *
 * @param {EventsPageProps} props Page properties containing search query parameters
 * @returns {Promise<React.ReactElement>} Discovery catalog page view
 */
export default async function EventsPage({
  searchParams,
}: EventsPageProps): Promise<React.ReactElement> {
  const resolvedParams = await searchParams;

  const getParam = (key: string): string | undefined => {
    const val = resolvedParams[key];
    if (Array.isArray(val)) return val[0];
    return val;
  };

  const query = new URLSearchParams();
  const search = getParam('search');
  const category = getParam('category');
  const city = getParam('city');
  const venue = getParam('venue');
  const location = getParam('location');
  const startDate = getParam('startDate');
  const endDate = getParam('endDate');
  const page = getParam('page');
  const limit = getParam('limit');

  if (search) query.set('search', search);
  if (category && category !== 'ALL') query.set('category', category);
  if (city) query.set('city', city);
  if (venue) query.set('venue', venue);
  if (location) query.set('location', location);
  if (startDate) query.set('startDate', startDate);
  if (endDate) query.set('endDate', endDate);
  if (page && Number(page) > 1) query.set('page', page);
  if (limit) query.set('limit', limit);

  const queryString = query.toString();
  const endpoint = queryString ? `/api/events?${queryString}` : '/api/events';

  let events: EventSummary[] = [];
  let meta = undefined;

  try {
    const response = await serverFetch<PaginatedResult<EventSummary>>(endpoint, {
      revalidate: 60,
    });
    if (response) {
      events = response.items || [];
      meta = response.meta;
    }
  } catch {
    // If backend returns an error or is unreachable, degrade gracefully with empty state
    events = [];
  }

  return (
    <div className="wrap py-8 sm:py-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 pb-6 border-b border-[var(--line)]">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            Ethiopia Event Discovery
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-1">
            Discover Events
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted)] max-w-2xl mt-2">
            Browse live sessions, tech summits, and cultural nights across Addis Ababa. Pay securely
            with Chapa in Ethiopian Birr.
          </p>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <EventFilters />

      {/* Discovery Events Grid */}
      <EventList events={events} />

      {/* Connected Pagination Controls */}
      {meta && meta.totalPages > 1 && <EventPagination meta={meta} />}
    </div>
  );
}

