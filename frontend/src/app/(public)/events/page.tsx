import React from 'react';
import type { Metadata } from 'next';
import { serverFetch, type PaginatedResult } from '@/lib/api/server';
import { EventFilters } from '@/features/events/components/EventFilters';
import { FeaturedEventCard } from '@/features/events/components/FeaturedEventCard';
import { EventList } from '@/features/events/components/EventList';
import { EventPagination } from '@/features/events/components/EventPagination';
import type { EventSummary } from '@/features/events/types';

export const metadata: Metadata = {
  title: 'Discover Events in Ethiopia — Rally',
  description:
    'Browse live sessions, tech summits, concerts, and cultural nights across Addis Ababa. Pay securely with Chapa in Ethiopian Birr.',
  alternates: {
    canonical: '/events',
  },
  openGraph: {
    title: 'Discover Events in Ethiopia — Rally',
    description:
      'Browse live sessions, tech summits, concerts, and cultural nights across Addis Ababa.',
    url: '/events',
    type: 'website',
  },
};

export interface EventsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

/**
 * Discovery catalog page fetching live published events from the backend API.
 * Displays "WHAT’S ON." hero header, search bar, category pills, city and date filters,
 * featured hero card when available, and 3-column event grid.
 *
 * @param {EventsPageProps} props Route search parameters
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
  const when = getParam('when');
  const page = getParam('page');
  const limit = getParam('limit');

  if (search) query.set('search', search);
  if (category && category !== 'ALL') query.set('category', category);
  if (city && city !== 'All cities') query.set('city', city);
  if (page && Number(page) > 1) query.set('page', page);
  if (limit) query.set('limit', limit);

  // Translate 'when' date filter to backend datetime bounds
  if (when && when !== 'Any date') {
    const now = new Date();
    if (when === 'This weekend') {
      const day = now.getDay();
      const diffToFriday = (5 - day + 7) % 7;
      const fri = new Date(now);
      fri.setDate(now.getDate() + diffToFriday);
      fri.setHours(0, 0, 0, 0);
      const sun = new Date(fri);
      sun.setDate(fri.getDate() + 2);
      sun.setHours(23, 59, 59, 999);
      query.set('startDate', fri.toISOString());
      query.set('endDate', sun.toISOString());
    } else if (when === 'This month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      query.set('startDate', startOfMonth.toISOString());
      query.set('endDate', endOfMonth.toISOString());
    }
  }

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
    events = [];
  }

  const displayEvents: EventSummary[] = events;

  const isDefaultView =
    (!category || category === 'ALL') &&
    !search &&
    (!page || page === '1') &&
    (!city || city === 'All cities') &&
    (!when || when === 'Any date');

  const featuredEvent =
    isDefaultView && displayEvents.length > 0 ? displayEvents[0] : null;

  // Grid displays events; when hero is active, hero event is promoted to hero card
  const gridEvents = featuredEvent
    ? displayEvents.filter((e) => e.id !== featuredEvent.id)
    : displayEvents;

  return (
    <div className="attendee-page-body">
      <div className="attendee-wrap">
        {/* Header Block with Rainbow Kicker */}
        <div className="attendee-header-block">
          <div className="attendee-kicker">
            <span className="attendee-kicker-bar" />
            <span className="attendee-kicker-text">DISCOVER</span>
          </div>
          <h1 className="attendee-hero-title">WHAT’S ON.</h1>
        </div>

        {/* Search Bar, Category Filter Pills, & City / Date Dropdowns */}
        <EventFilters
          selectedCategory={category}
          selectedCity={city}
          selectedWhen={when}
        />

        {/* Featured Horizontal Hero Card (shown when available on default view) */}
        {featuredEvent && <FeaturedEventCard event={featuredEvent} />}

        {/* 3-Column Events Grid with count bar */}
        <EventList events={gridEvents} totalCount={displayEvents.length} />

        {/* Connected Pagination Controls */}
        {meta && meta.totalPages > 1 && <EventPagination meta={meta} />}
      </div>
    </div>
  );
}
