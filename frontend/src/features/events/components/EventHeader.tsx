import React from 'react';
import Link from 'next/link';
import { Calendar, Clock, MapPin, ArrowLeft, ExternalLink } from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';
import { formatDate, formatDateTimeRange } from '@/lib/utils/date';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { BannerImage } from '@/components/shared/BannerImage';
import type { EventDetail } from '../types/event.types';

export interface EventHeaderProps {
  event: EventDetail;
}

/**
 * Event detail hero header rendering cover imagery, category badge, lifecycle status,
 * back navigation, and key event logistical facts (date, time, venue, city, map link).
 *
 * @param {EventHeaderProps} props Component properties containing event details
 * @returns {React.ReactElement} Detail header and logistical facts strip
 */
export function EventHeader({ event }: EventHeaderProps): React.ReactElement {
  const formattedDate = formatDate(event.startAt, 'EEE, MMM d, yyyy');
  const formattedTimeRange = formatDateTimeRange(event.startAt, event.endAt);
  const venueLocation = event.venue && event.city
    ? `${event.venue}, ${event.city}`
    : event.venue || event.city || event.location || 'Addis Ababa';

  const mapsQuery = event.latitude && event.longitude
    ? `${event.latitude},${event.longitude}`
    : venueLocation;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`;

  const isClosed = event.status === 'CLOSED';
  const isCompleted = event.status === 'COMPLETED';

  return (
    <div className="space-y-6">
      {/* Back to Events Navigation */}
      <Link
        href={ROUTES.EXPLORE}
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] transition-colors"
      >
        <ArrowLeft size={14} />
        <span>Back to Events</span>
      </Link>

      {/* Hero Banner Poster */}
      <div className="relative aspect-[16/9] w-full rounded-3xl overflow-hidden bg-[var(--surface)] border border-[var(--line)] shadow-xl">
        <BannerImage
          src={event.bannerUrl}
          alt={event.title}
          aspectRatio="auto"
          priority
          className="w-full h-full rounded-none border-0"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

        {/* Top-Left Category Badge */}
        <div className="absolute top-4 left-4 z-10">
          <Badge variant="neutral" className="bg-black/60 backdrop-blur-md text-white border-white/20">
            {event.category}
          </Badge>
        </div>

        {/* Top-Right Status Badge (when Closed or Completed) */}
        {(isClosed || isCompleted) && (
          <div className="absolute top-4 right-4 z-10">
            <StatusBadge status={event.status} type="event" size="md" />
          </div>
        )}

        {/* Event Title Overlay */}
        <div className="absolute bottom-4 left-4 right-4 text-white z-10">
          <h1 className="text-2xl sm:text-4xl font-extrabold font-display uppercase tracking-tight leading-tight">
            {event.title}
          </h1>
        </div>
      </div>

      {/* Key Facts Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Date Fact Card */}
        <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--line)] flex items-start gap-3 shadow-sm">
          <Calendar size={18} className="text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
              Date
            </span>
            <span className="text-sm font-bold text-[var(--fg)] truncate block">
              {formattedDate}
            </span>
          </div>
        </div>

        {/* Time Fact Card */}
        <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--line)] flex items-start gap-3 shadow-sm">
          <Clock size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
              Time
            </span>
            <span className="text-sm font-bold text-[var(--fg)] truncate block">
              {formattedTimeRange}
            </span>
          </div>
        </div>

        {/* Venue & City Fact Card */}
        <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--line)] flex items-start gap-3 shadow-sm">
          <MapPin size={18} className="text-rose-400 flex-shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
              Venue & City
            </span>
            <span className="text-sm font-bold text-[var(--fg)] truncate block">
              {venueLocation}
            </span>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-400 hover:underline mt-0.5"
            >
              <span>Open in Maps</span>
              <ExternalLink size={10} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

