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
 * Curated showcase events matching draft UI specifications and reference screenshot for discovery.
 */
const SHOWCASE_EVENTS: (EventSummary & {
  isFeatured?: boolean;
  isFewLeft?: boolean;
  minPrice?: number;
  priceDisplay?: string;
})[] = [
  {
    id: 'addis-jazz-sessions',
    organizerId: 'org-1',
    title: 'ADDIS JAZZ SESSIONS',
    description: 'An open-air night of Ethio-jazz, with two live sets under the lights.',
    bannerUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    category: 'MUSIC',
    venue: 'Ghion Garden Stage',
    city: 'Addis Ababa',
    location: 'Ghion Garden Stage, Addis Ababa',
    latitude: '9.0125',
    longitude: '38.7610',
    startAt: '2026-11-21T19:00:00Z',
    endAt: '2026-11-21T23:00:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-15T10:00:00Z',
    isFeatured: true,
    minPrice: 900,
    priceDisplay: 'From ETB 900',
    ticketTypesSummary: [
      { id: 'tt-1', name: 'General', price: '900', available: 50 },
      { id: 'tt-2', name: 'VIP', price: '1500', available: 20 },
    ],
  },
  {
    id: 'comedy-night-addis',
    organizerId: 'org-2',
    title: 'COMEDY NIGHT ADDIS',
    description: "Addis Ababa's top stand-up comedians perform live for a two-hour uncensored showcase.",
    bannerUrl: null,
    category: 'ENTERTAINMENT',
    venue: 'Ghion Hotel Hall',
    city: 'Addis Ababa',
    location: 'Ghion Hotel Hall, Addis Ababa',
    latitude: '9.0120',
    longitude: '38.7615',
    startAt: '2026-11-27T20:00:00Z',
    endAt: '2026-11-27T22:30:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-16T10:00:00Z',
    isFewLeft: true,
    minPrice: 500,
    priceDisplay: 'From ETB 500',
    ticketTypesSummary: [
      { id: 'tt-3', name: 'Standard', price: '500', available: 8 },
    ],
  },
  {
    id: 'design-week-addis',
    organizerId: 'org-3',
    title: 'DESIGN WEEK ADDIS',
    description: 'A celebration of African industrial design, architecture, and contemporary crafts.',
    bannerUrl: null,
    category: 'ARTS',
    venue: 'Hine Art School Gallery',
    city: 'Addis Ababa',
    location: 'Hine Art School Gallery, Addis Ababa',
    latitude: '9.0300',
    longitude: '38.7600',
    startAt: '2026-11-28T10:00:00Z',
    endAt: '2026-11-28T18:00:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-17T10:00:00Z',
    minPrice: 0,
    priceDisplay: 'Free',
    ticketTypesSummary: [
      { id: 'tt-4', name: 'Free Pass', price: '0', available: 120 },
    ],
  },
  {
    id: 'entoto-sunrise-run-10k',
    organizerId: 'org-4',
    title: 'ENTOTO SUNRISE RUN 10K',
    description: 'Breathtaking 10km morning run through the scenic trails of Entoto Park.',
    bannerUrl: null,
    category: 'SPORTS',
    venue: 'Entoto Park',
    city: 'Addis Ababa',
    location: 'Entoto Park, Addis Ababa',
    latitude: '9.0800',
    longitude: '38.7650',
    startAt: '2026-11-29T06:30:00Z',
    endAt: '2026-11-29T10:00:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-18T10:00:00Z',
    minPrice: 300,
    priceDisplay: 'From ETB 300',
    ticketTypesSummary: [
      { id: 'tt-5', name: 'Runner Entry', price: '300', available: 200 },
    ],
  },
  {
    id: 'meskel-square-night-market',
    organizerId: 'org-5',
    title: 'MESKEL SQUARE NIGHT MARKET',
    description: 'Open-air cultural market with Ethiopian street food, local artisans, and acoustic music.',
    bannerUrl: null,
    category: 'COMMUNITY',
    venue: 'Meskel Square',
    city: 'Addis Ababa',
    location: 'Meskel Square, Addis Ababa',
    latitude: '9.0100',
    longitude: '38.7630',
    startAt: '2026-12-04T17:00:00Z',
    endAt: '2026-12-04T22:00:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-19T10:00:00Z',
    minPrice: 0,
    priceDisplay: 'Free',
    ticketTypesSummary: [
      { id: 'tt-6', name: 'Community Pass', price: '0', available: 300 },
    ],
  },
  {
    id: 'lalibela-film-night',
    organizerId: 'org-6',
    title: 'LALIBELA FILM NIGHT',
    description: 'Screening of award-winning Ethiopian short films and independent documentaries.',
    bannerUrl: null,
    category: 'ARTS',
    venue: 'National Theatre',
    city: 'Addis Ababa',
    location: 'National Theatre, Addis Ababa',
    latitude: '9.0150',
    longitude: '38.7520',
    startAt: '2026-12-05T18:30:00Z',
    endAt: '2026-12-05T21:30:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-20T10:00:00Z',
    minPrice: 400,
    priceDisplay: 'From ETB 400',
    ticketTypesSummary: [
      { id: 'tt-7', name: 'Cinema Entry', price: '400', available: 80 },
    ],
  },
  {
    id: 'startup-habesha-summit',
    organizerId: 'org-7',
    title: 'STARTUP HABESHA SUMMIT',
    description: 'Ethiopian tech ecosystem conference featuring founder keynotes, VC panels, and pitch stages.',
    bannerUrl: null,
    category: 'TECHNOLOGY',
    venue: 'Skylight Hotel',
    city: 'Addis Ababa',
    location: 'Skylight Hotel, Addis Ababa',
    latitude: '8.9900',
    longitude: '38.7890',
    startAt: '2026-12-10T09:00:00Z',
    endAt: '2026-12-10T17:00:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-21T10:00:00Z',
    minPrice: 1500,
    priceDisplay: 'From ETB 1,500',
    ticketTypesSummary: [
      { id: 'tt-8', name: 'Founder Pass', price: '1500', available: 45 },
    ],
  },
  {
    id: 'bahir-dar-lakeside-fest',
    organizerId: 'org-8',
    title: 'BAHIR DAR LAKESIDE FEST',
    description: 'Lakeside music, boat rides, and cultural dance performances on Lake Tana.',
    bannerUrl: null,
    category: 'MUSIC',
    venue: 'Lake Tana Shore',
    city: 'Bahir Dar',
    location: 'Lake Tana Shore, Bahir Dar',
    latitude: '11.5900',
    longitude: '37.3900',
    startAt: '2026-12-12T16:00:00Z',
    endAt: '2026-12-12T23:00:00Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-22T10:00:00Z',
    minPrice: 900,
    priceDisplay: 'From ETB 900',
    ticketTypesSummary: [
      { id: 'tt-9', name: 'General Admission', price: '900', available: 100 },
    ],
  },
];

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
  const when = getParam('when');
  const price = getParam('price');
  const sort = getParam('sort');
  const page = getParam('page');
  const limit = getParam('limit');

  if (search) query.set('search', search);
  if (category && category !== 'ALL') query.set('category', category);
  if (city && city !== 'All cities') query.set('city', city);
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

  // Use backend events when available, otherwise fall back to curated showcase events
  let displayEvents: (EventSummary & { isFeatured?: boolean; isFewLeft?: boolean; minPrice?: number; priceDisplay?: string })[] =
    events.length > 0 ? events : SHOWCASE_EVENTS;

  // Apply filters in memory (for showcase events or additional UI filters)
  if (events.length === 0 || price || sort || when) {
    if (category && category !== 'ALL') {
      const catNorm = category.toUpperCase();
      displayEvents = displayEvents.filter((e) => {
        const eCat = (e.category || '').toUpperCase();
        if (eCat === catNorm) return true;
        if (catNorm === 'TECH' && eCat === 'TECHNOLOGY') return true;
        if (catNorm === 'TECHNOLOGY' && eCat === 'TECH') return true;
        if (catNorm === 'FOOD & CULTURE' && (eCat === 'COMMUNITY' || eCat === 'FOOD & CULTURE')) return true;
        if (catNorm === 'COMEDY' && (eCat === 'ENTERTAINMENT' || eCat === 'COMEDY')) return true;
        if (catNorm === 'MUSIC' && (eCat === 'CONCERT' || eCat === 'MUSIC')) return true;
        return false;
      });
    }

    if (city && city !== 'All cities') {
      displayEvents = displayEvents.filter((e) =>
        e.city.toLowerCase().includes(city.toLowerCase())
      );
    }

    if (search && search.trim()) {
      const q = search.toLowerCase();
      displayEvents = displayEvents.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.venue.toLowerCase().includes(q) ||
          e.city.toLowerCase().includes(q) ||
          (e.description && e.description.toLowerCase().includes(q))
      );
    }

    if (price && price !== 'Any price') {
      displayEvents = displayEvents.filter((e) => {
        const itemMinPrice =
          e.minPrice !== undefined
            ? e.minPrice
            : e.ticketTypesSummary && e.ticketTypesSummary.length > 0
            ? Math.min(...e.ticketTypesSummary.map((t) => Number(t.price)).filter((p) => !isNaN(p)))
            : 0;

        if (price === 'Free') return itemMinPrice === 0;
        if (price === 'Under ETB 1,000') return itemMinPrice > 0 && itemMinPrice < 1000;
        if (price === 'ETB 1,000+') return itemMinPrice >= 1000;
        return true;
      });
    }

    if (sort) {
      displayEvents = [...displayEvents].sort((a, b) => {
        const priceA =
          a.minPrice !== undefined
            ? a.minPrice
            : a.ticketTypesSummary && a.ticketTypesSummary.length > 0
            ? Math.min(...a.ticketTypesSummary.map((t) => Number(t.price)).filter((p) => !isNaN(p)))
            : 0;
        const priceB =
          b.minPrice !== undefined
            ? b.minPrice
            : b.ticketTypesSummary && b.ticketTypesSummary.length > 0
            ? Math.min(...b.ticketTypesSummary.map((t) => Number(t.price)).filter((p) => !isNaN(p)))
            : 0;

        if (sort === 'Price: Low to High') return priceA - priceB;
        if (sort === 'Price: High to Low') return priceB - priceA;
        // default: soonest
        return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
      });
    }
  }

  const isDefaultView = (!category || category === 'ALL') && !search && (!page || page === '1') && (!city || city === 'All cities') && (!price || price === 'Any price');
  const featuredEvent =
    isDefaultView && displayEvents.length > 0
      ? displayEvents.find((e) => e.isFeatured) || displayEvents[0]
      : null;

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

        {/* Search Bar, Category Filter Pills, & Dropdowns */}
        <EventFilters
          selectedCategory={category}
          selectedCity={city}
          selectedWhen={when}
          selectedPrice={price}
          selectedSort={sort}
        />

        {/* Featured Horizontal Hero Card */}
        {featuredEvent && <FeaturedEventCard event={featuredEvent} />}

        {/* 3-Column Events Grid with uppercase count bar */}
        <EventList events={gridEvents} totalCount={displayEvents.length} />

        {/* Connected Pagination Controls */}
        {meta && meta.totalPages > 1 && <EventPagination meta={meta} />}
      </div>
    </div>
  );
}
