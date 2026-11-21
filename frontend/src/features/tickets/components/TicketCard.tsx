'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, MapPin } from 'lucide-react';
import { BannerImage, EventDateTime, StatusBadge } from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import type { TicketGroup } from '../utils/groupTickets';

export interface TicketCardProps {
  group: TicketGroup;
}

/**
 * Event-grouped ticket wallet card with a banner, date badge and one row per issued pass.
 *
 * @param {TicketCardProps} props Component properties
 * @param {TicketGroup} props.group Tickets sharing one event
 * @returns {React.ReactElement} Ticket wallet card
 */
export function TicketCard({ group }: TicketCardProps): React.ReactElement {
  const startAt = group.startAt ?? group.tickets[0]?.event?.startAt;
  const endAt = group.event?.endAt ?? group.tickets[0]?.event?.endAt;
  const venue = group.event?.location ?? group.tickets[0]?.event?.location;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--fg)]/30 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
      <div className="relative w-20 shrink-0">
        <BannerImage
          src={group.event?.bannerUrl}
          alt={group.title || 'Event'}
          aspectRatio="square"
          className="rounded-xl"
        />
        {startAt && (
          <div className="absolute -bottom-2 -right-2">
            <EventDateTime startAt={startAt} format="badge" showIcon={false} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <strong className="block truncate text-lg font-extrabold uppercase tracking-tight text-[var(--fg)]">
          {group.title || 'Event'}
        </strong>
        {startAt && (
          <EventDateTime startAt={startAt} endAt={endAt} format="range" className="mt-1" />
        )}
        {venue && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--muted)]">
            <MapPin size={13} className="shrink-0" />
            <span className="truncate">{venue}</span>
          </div>
        )}

        <div className="mt-3 flex flex-col gap-2">
          {group.tickets.map((ticket) => (
            <Link
              key={ticket.id}
              href={ROUTES.ATTENDEE.TICKET_DETAIL(ticket.id)}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 transition-colors hover:border-[var(--fg)]"
            >
              <span className="min-w-0 truncate font-mono text-[0.7rem] uppercase tracking-wider text-[var(--muted)]">
                {ticket.ticketType?.name ?? 'Ticket'} · {ticket.ticketCode}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <StatusBadge status={ticket.status} type="ticket" size="sm" />
                <ChevronRight size={16} className="text-[var(--muted)]" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
