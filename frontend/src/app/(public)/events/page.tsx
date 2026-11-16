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
};

export interface EventsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

/**
 * Discovery catalog page strictly matching the draft and reference screenshot.
 * Displays "WHAT’S ON." hero header, search input, category pills, filter dropdowns,
 * prominent featured hero card, and 3-column glowing event cards grid.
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
    events = [];
  }

  const isDefaultView = (!category || category === 'ALL') && !search && (!page || page === '1');
  const featuredEvent =
    isDefaultView && events.length > 0
      ? events.find((e) => (e as { isFeatured?: boolean }).isFeatured) || events[0]
      : null;

  // Grid displays events; when hero is active, hero event is promoted to hero card
  const gridEvents = featuredEvent
    ? events.filter((e) => e.id !== featuredEvent.id)
    : events;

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

        {/* Search Bar, Category Filter Pills, & Dropdowns */}
        <EventFilters />

        {/* Featured Horizontal Hero Card */}
        {featuredEvent && <FeaturedEventCard event={featuredEvent} />}

        {/* 3-Column Events Grid with uppercase count bar */}
        <EventList events={gridEvents} totalCount={events.length} />

        {/* Connected Pagination Controls */}
        {meta && meta.totalPages > 1 && <EventPagination meta={meta} />}
      </div>
    </div>
  );
}
