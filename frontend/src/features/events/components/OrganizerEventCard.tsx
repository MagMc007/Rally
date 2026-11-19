'use client';

import React from 'react';
import Link from 'next/link';
import { Calendar, ExternalLink, QrCode, Settings } from 'lucide-react';
import { EventStatusBadge } from './EventStatusBadge';
import { formatDate } from '@/lib/utils/date';
import { ROUTES } from '@/lib/constants/routes';
import type { EventSummary } from '../types/event.types';

export interface OrganizerEventCardProps {
  event: EventSummary;
}

/**
 * Event card presentation strictly matching the Organizer Events dashboard aesthetic.
 * Displays banner thumbnail, status indicators, ticket sales velocity progress bar,
 * gross earnings, and administrative navigation shortcuts.
 *
 * @param {OrganizerEventCardProps} props Card properties
 * @returns {React.ReactElement} Organizer event card
 */
export function OrganizerEventCard({ event }: OrganizerEventCardProps): React.ReactElement {
  const sold =
    event.totalSold ??
    (Array.isArray(event.ticketTypes)
      ? event.ticketTypes.reduce((sum, t) => sum + (t.soldQuantity ?? 0), 0)
      : 0);

  const capacity =
    event.totalCapacity ??
    (Array.isArray(event.ticketTypes)
      ? event.ticketTypes.reduce((sum, t) => sum + (t.quantity ?? 0), 0)
      : 0);

  const percent = capacity > 0 ? Math.min(100, Math.round((sold / capacity) * 100)) : 0;

  const grossRevenue =
    event.grossRevenue ??
    (Array.isArray(event.ticketTypes)
      ? event.ticketTypes
          .reduce((sum, t) => sum + (t.soldQuantity ?? 0) * Number(t.price ?? 0), 0)
          .toFixed(2)
      : '0.00');

  const formattedDate = formatDate(event.startAt, 'MMM d, yyyy');
  const locationLabel = [event.venue, event.city].filter(Boolean).join(', ') || event.location;

  return (
    <article className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl overflow-hidden flex flex-col justify-between shadow-md hover:border-[var(--fg)] transition-all">
      {/* Banner & Badges */}
      <div className="relative aspect-[16/9] w-full bg-[var(--band)] overflow-hidden">
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={event.title}
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[var(--surface)] to-[var(--band)]">
            <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
              No Banner Image
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

        <div className="absolute top-3 left-3 z-10">
          <EventStatusBadge
            status={event.status}
            size="sm"
            className="bg-black/75 backdrop-blur-sm border-white/25 shadow-md"
          />
        </div>

        <div className="absolute bottom-3 left-3 right-3 text-white text-xs font-mono font-medium flex items-center justify-between">
          <span>{event.category}</span>
        </div>
      </div>

      {/* Body Details */}
      <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
        <div>
          <Link
            href={ROUTES.ORGANIZER.EVENT_OVERVIEW(event.id)}
            className="hover:underline focus:outline-none"
          >
            <h3 className="text-xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] leading-snug line-clamp-2">
              {event.title}
            </h3>
          </Link>

          <div className="flex items-center gap-2 text-xs font-mono text-[var(--muted)] mt-2">
            <Calendar size={13} className="text-emerald-400 shrink-0" />
            <span className="truncate">
              {formattedDate}
              {locationLabel ? ` · ${locationLabel}` : ''}
            </span>
          </div>
        </div>

        {/* Capacity & Velocity Meter */}
        <div className="space-y-1.5 pt-3 border-t border-[var(--line)]">
          <div className="flex justify-between text-xs font-mono">
            <span className="text-[var(--muted)]">Tickets Sold:</span>
            <span className="text-[var(--fg)] font-bold">
              {sold} / {capacity} ({percent}%)
            </span>
          </div>

          <div className="w-full h-2 bg-[var(--line)] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${percent}%`,
                background: 'var(--rainbow)',
              }}
            />
          </div>

          <div className="flex justify-between text-xs font-mono pt-1">
            <span className="text-[var(--muted)]">Gross Revenue:</span>
            <span className="text-emerald-400 font-bold tabular-nums">
              {Number(grossRevenue).toLocaleString()} ETB
            </span>
          </div>
        </div>

        {/* Action Shortcuts */}
        <div className="pt-4 border-t border-[var(--line)] grid grid-cols-3 gap-2">
          <Link
            href={ROUTES.ORGANIZER.EVENT_OVERVIEW(event.id)}
            className="py-2 px-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] font-mono text-[11px] uppercase font-bold text-[var(--fg)] hover:border-[var(--fg)] flex items-center justify-center gap-1.5 transition-colors"
            title="Manage Event Overview"
          >
            <Settings size={12} />
            <span>Manage</span>
          </Link>

          <Link
            href={ROUTES.EVENT_DETAIL(event.id)}
            className="py-2 px-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] font-mono text-[11px] uppercase text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)] flex items-center justify-center gap-1.5 transition-colors"
            title="View Public Event Page"
          >
            <ExternalLink size={12} />
            <span>Public</span>
          </Link>

          <Link
            href={ROUTES.ORGANIZER.EVENT_CHECK_IN(event.id)}
            className="py-2 px-2 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-[11px] uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] flex items-center justify-center gap-1.5 transition-all shadow-sm"
            title="Open Gate Check-in Scanner"
          >
            <QrCode size={12} />
            <span>Gate</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

