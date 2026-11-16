import React from 'react';
import Link from 'next/link';
import { MapPin, Calendar } from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';
import { formatDate, toZonedDate } from '@/lib/utils/date';
import { format } from 'date-fns';
import type { EventSummary } from '../types/event.types';

export interface EventCardProps {
  event: EventSummary;
}

const CATEGORY_DISPLAY_MAP: Record<string, string> = {
  ENTERTAINMENT: 'COMEDY',
  COMMUNITY: 'FOOD & CULTURE',
  TECHNOLOGY: 'TECH',
};

const CATEGORY_GRADIENTS: Record<string, { c1: string; c2: string; c3: string }> = {
  COMEDY: { c1: '#ff4d4d', c2: '#ff9a2e', c3: '#8b1fff' },
  ENTERTAINMENT: { c1: '#ff4d4d', c2: '#ff9a2e', c3: '#8b1fff' },
  ARTS: { c1: '#ff3d8a', c2: '#ff9a2e', c3: '#6a5cff' },
  SPORTS: { c1: '#1ed6a0', c2: '#22c3e6', c3: '#ffd21f' },
  COMMUNITY: { c1: '#ffd21f', c2: '#ff9a2e', c3: '#ff4d4d' },
  'FOOD & CULTURE': { c1: '#ffd21f', c2: '#ff9a2e', c3: '#ff4d4d' },
  TECH: { c1: '#22c3e6', c2: '#3b7bff', c3: '#8b1fff' },
  TECHNOLOGY: { c1: '#22c3e6', c2: '#3b7bff', c3: '#8b1fff' },
  MUSIC: { c1: '#22c3e6', c2: '#ff3d8a', c3: '#ffd21f' },
  CONCERT: { c1: '#ff2a85', c2: '#8b1fff', c3: '#ff9a2e' },
  CONFERENCE: { c1: '#3b7bff', c2: '#6a5cff', c3: '#1ed6a0' },
  WORKSHOP: { c1: '#ff9a2e', c2: '#ffd21f', c3: '#ff4d4d' },
  BUSINESS: { c1: '#3b7bff', c2: '#22c3e6', c3: '#1ed6a0' },
};

/**
 * Returns gradient orb colors deterministically for an event.
 *
 * @param {string} category Event category
 * @param {string} id Event unique identifier
 * @returns {{ c1: string; c2: string; c3: string }} Hex color triplets
 */
function getGradientTheme(category: string, id: string): { c1: string; c2: string; c3: string } {
  const normalized = category?.toUpperCase();
  if (CATEGORY_GRADIENTS[normalized]) {
    return CATEGORY_GRADIENTS[normalized];
  }
  const palettes = Object.values(CATEGORY_GRADIENTS);
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return palettes[hash % palettes.length];
}

/**
 * Event card item strictly implementing the draft UI and screenshot specifications.
 * Features glowing colorful orb backgrounds, category pill chip, dual-line date badge,
 * venue/city metadata, and transparent price tags.
 *
 * @param {EventCardProps} props Component properties containing event data
 * @returns {React.ReactElement} Discoverable event card item
 */
export function EventCard({ event }: EventCardProps): React.ReactElement {
  const zonedDate = toZonedDate(event.startAt);
  const day = format(zonedDate, 'd');
  const month = format(zonedDate, 'MMM').toUpperCase();
  const dateFormatted = formatDate(event.startAt, 'EEE, d MMM yyyy').toUpperCase();
  const timeFormatted = format(zonedDate, 'h:mm a').toUpperCase();
  const venueLocation = event.venue && event.city
    ? `${event.venue}, ${event.city}`
    : event.venue || event.city || event.location || 'Addis Ababa';

  const rawCat = (event.category || '').toUpperCase();
  const displayCategory = CATEGORY_DISPLAY_MAP[rawCat] || event.category;
  const gradient = getGradientTheme(event.category, event.id);
  const bannerUrl = event.bannerUrl || (event as { banner_url?: string | null }).banner_url;

  // Compute price tag
  let priceDisplay = 'Tickets Available';
  const customEvent = event as unknown as { priceDisplay?: string; minPrice?: number; isFewLeft?: boolean };
  if (customEvent.priceDisplay) {
    priceDisplay = customEvent.priceDisplay;
  } else if (customEvent.minPrice !== undefined) {
    const min = Number(customEvent.minPrice);
    priceDisplay = min === 0 ? 'Free' : `From ETB ${min.toLocaleString()}`;
  } else if (event.ticketTypesSummary && event.ticketTypesSummary.length > 0) {
    const prices = event.ticketTypesSummary.map((t) => Number(t.price)).filter((p) => !isNaN(p));
    if (prices.length > 0) {
      const min = Math.min(...prices);
      priceDisplay = min === 0 ? 'Free' : `From ETB ${min.toLocaleString()}`;
    }
  }

  const isClosed = event.status === 'CLOSED';
  const isCompleted = event.status === 'COMPLETED';
  const isFewLeft =
    customEvent.isFewLeft ||
    Boolean(
      event.ticketTypesSummary &&
        event.ticketTypesSummary.length > 0 &&
        event.ticketTypesSummary.some((t) => t.available > 0 && t.available <= 15)
    );

  return (
    <Link href={ROUTES.EVENT_DETAIL(event.id)} className="block no-underline">
      <div className="event-card-item">
        {/* Visual Thumbnail with Banner Image or Gradient Orbs & Badges */}
        <div className="event-card-thumb relative overflow-hidden">
          {bannerUrl ? (
            <>
              <img
                src={bannerUrl}
                alt={event.title}
                className="absolute inset-0 w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/30 pointer-events-none" />
            </>
          ) : (
            <div
              className="event-card-orbs"
              style={{
                background: `radial-gradient(circle at 25% 45%, ${gradient.c1} 0%, transparent 60%),
                             radial-gradient(circle at 75% 35%, ${gradient.c2} 0%, transparent 65%),
                             radial-gradient(circle at 50% 85%, ${gradient.c3} 0%, transparent 70%),
                             #0c0c14`,
              }}
            />
          )}

          {/* Category Chip Top-Left */}
          <span className="event-cat-chip relative z-10">{displayCategory}</span>

          {/* Date Badge Top-Right */}
          <div className="event-date-badge relative z-10">
            <span className="date-day">{day}</span>
            <span className="date-month">{month}</span>
          </div>
        </div>

        {/* Card Details Body */}
        <div className="event-card-info">
          <h3 className="event-card-title line-clamp-1">{event.title}</h3>

          <div className="event-card-meta">
            <div className="event-meta-line">
              <MapPin size={14} className="meta-icon" />
              <span className="truncate">{venueLocation}</span>
            </div>
            <div className="event-meta-line">
              <Calendar size={14} className="meta-icon" />
              <span>
                {dateFormatted} · {timeFormatted}
              </span>
            </div>
          </div>

          <div className="event-card-footer">
            <span className="event-price-tag">{priceDisplay}</span>
            {isClosed ? (
              <span className="font-mono text-[10px] text-rose-400 uppercase font-bold">Sold Out</span>
            ) : isCompleted ? (
              <span className="font-mono text-[10px] text-[var(--muted)] uppercase">Ended</span>
            ) : isFewLeft ? (
              <span className="font-mono text-[10px] tracking-wider text-amber-500 uppercase font-bold">
                FEW LEFT
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}
