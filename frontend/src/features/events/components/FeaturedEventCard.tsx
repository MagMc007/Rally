import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';
import { formatDate, toZonedDate } from '@/lib/utils/date';
import { format } from 'date-fns';
import type { EventSummary } from '../types/event.types';

export interface FeaturedEventCardProps {
  event: EventSummary;
}

const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  ENTERTAINMENT: 'COMEDY',
  COMMUNITY: 'FOOD & CULTURE',
  TECHNOLOGY: 'TECH',
};

/**
 * Featured horizontal hero event card matching the draft specification.
 * Renders prominent left banner artwork, category kicker, date/time meta strip,
 * and prominent call-to-action button linking to event details.
 *
 * @param {FeaturedEventCardProps} props Component properties containing event data
 * @returns {React.ReactElement} Featured hero card component
 */
export function FeaturedEventCard({ event }: FeaturedEventCardProps): React.ReactElement {
  const displayCategory = (CATEGORY_DISPLAY_NAMES[event.category] || event.category || 'MUSIC').toUpperCase();
  const zonedDate = toZonedDate(event.startAt);
  const formattedDate = formatDate(event.startAt, 'EEE, d MMM yyyy').toUpperCase();
  const formattedTime = format(zonedDate, 'h:mm a').toUpperCase();
  const venueLocation = (event.venue || event.location || 'Addis Ababa').toUpperCase();

  // Determine price display if ticketTypesSummary or minPrice is available
  let priceDisplay = 'GET TICKETS';
  if (event.ticketTypesSummary && event.ticketTypesSummary.length > 0) {
    const prices = event.ticketTypesSummary.map((t) => Number(t.price)).filter((p) => !isNaN(p));
    if (prices.length > 0) {
      const min = Math.min(...prices);
      priceDisplay = min === 0 ? 'FREE' : `FROM ETB ${min.toLocaleString()}`;
    }
  }

  const bgImage =
    event.bannerUrl ||
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80';

  return (
    <Link href={ROUTES.EVENT_DETAIL(event.id)} className="block no-underline">
      <div className="featured-hero-card">
        {/* Left Side: Artwork with FEATURED Badge */}
        <div
          className="featured-hero-left"
          style={{
            backgroundImage: `url('${bgImage}')`,
            backgroundColor: '#12121a',
          }}
        >
          <span className="featured-pill-badge">FEATURED</span>
        </div>

        {/* Right Side: Event Details */}
        <div className="featured-hero-right">
          <div className="featured-kicker">
            <span className="featured-kicker-bar" />
            <span className="featured-kicker-text">
              {displayCategory} · {(event.city || 'ADDIS ABABA').toUpperCase()}
            </span>
          </div>

          <h2 className="featured-title">{event.title}</h2>
          <p className="featured-desc line-clamp-2">
            {event.description || 'Live sessions, cultural vibes, and performances in the heart of the city.'}
          </p>

          <div className="featured-meta-line">
            <span>{formattedDate}</span>
            <span>·</span>
            <span>{formattedTime}</span>
            <span>·</span>
            <span>{venueLocation}</span>
          </div>

          <div className="featured-action-row">
            <div className="featured-buy-btn">
              <span>{priceDisplay}</span>
              <ArrowRight size={15} />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
