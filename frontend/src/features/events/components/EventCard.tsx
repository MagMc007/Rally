import React from 'react';
import Link from 'next/link';
import { Calendar, MapPin, ArrowRight, User } from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';
import { formatDate } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { BannerImage } from '@/components/shared/BannerImage';
import type { EventSummary } from '../types/event.types';

export interface EventCardProps extends React.HTMLAttributes<HTMLDivElement> {
  event: EventSummary;
}

/**
 * Renders a discoverable event card matching the neo-brutalist visual style.
 * Displays banner imagery, categorization, Ethiopian date formatting, venue/city,
 * and navigation linking directly to the full event detail view.
 *
 * @param {EventCardProps} props Component properties containing event data
 * @returns {React.ReactElement} Clickable event card component
 */
export function EventCard({ event, className, ...props }: EventCardProps): React.ReactElement {
  const formattedDate = formatDate(event.startAt, 'MMM d, yyyy');
  const venueLocation = event.venue && event.city
    ? `${event.venue}, ${event.city}`
    : event.venue || event.city || event.location || 'Addis Ababa';

  const isClosed = event.status === 'CLOSED';
  const isCompleted = event.status === 'COMPLETED';

  return (
    <div
      className={cn(
        'group flex flex-col bg-[var(--surface)] border border-[var(--line)] rounded-3xl overflow-hidden cursor-pointer hover:border-[var(--fg)] transition-all duration-200 hover:-translate-y-1 shadow-md',
        className
      )}
      {...props}
    >
      <Link href={ROUTES.EVENT_DETAIL(event.id)} className="flex flex-col flex-1">
        {/* Poster / Cover Image */}
        <div className="relative aspect-[16/9] w-full bg-[var(--band)] overflow-hidden">
          <BannerImage
            src={event.bannerUrl}
            alt={event.title}
            aspectRatio="auto"
            className="w-full h-full rounded-none border-0 group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

          {/* Category Badge */}
          <div className="absolute top-3 left-3 z-10">
            <Badge variant="neutral" size="sm" className="bg-black/60 backdrop-blur-md text-white border-white/20">
              {event.category}
            </Badge>
          </div>

          {/* Status Badge (if not PUBLISHED) */}
          {(isClosed || isCompleted) && (
            <div className="absolute top-3 right-3 z-10">
              <StatusBadge status={event.status} type="event" size="sm" />
            </div>
          )}

          {/* Date and Location Banner Overlay */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-mono z-10">
            <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-sm px-2 py-1 rounded-lg">
              <Calendar size={13} className="text-emerald-400 flex-shrink-0" />
              <span>{formattedDate}</span>
            </div>
            <div className="flex items-center gap-1 bg-black/40 backdrop-blur-sm px-2 py-1 rounded-lg max-w-[50%]">
              <MapPin size={13} className="text-rose-400 flex-shrink-0" />
              <span className="truncate">{venueLocation}</span>
            </div>
          </div>
        </div>

        {/* Event Details Content */}
        <div className="p-5 flex-1 flex flex-col justify-between">
          <div>
            <h3 className="text-xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] line-clamp-2 leading-tight group-hover:text-emerald-400 transition-colors">
              {event.title}
            </h3>
            {event.description && (
              <p className="text-xs text-[var(--muted)] line-clamp-2 mt-2 leading-relaxed">
                {event.description}
              </p>
            )}
          </div>

          {/* Card Footer: Host & CTA */}
          <div className="mt-6 pt-4 border-t border-[var(--line)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-5 h-5 rounded-full bg-[var(--band)] border border-[var(--line)] flex items-center justify-center flex-shrink-0 text-[var(--muted)]">
                <User size={11} />
              </div>
              <span className="font-mono text-[11px] text-[var(--muted)] truncate">
                {event.organizer?.name || 'Organizer'}
              </span>
            </div>

            <div className="px-3.5 py-2 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider flex items-center gap-1.5 group-hover:bg-[var(--rainbow)] group-hover:text-[var(--on-rainbow)] transition-all flex-shrink-0">
              <span>{isClosed ? 'Sold Out' : isCompleted ? 'Ended' : 'View Event'}</span>
              <ArrowRight size={13} />
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
}

