'use client';

import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, Navigation, Receipt } from 'lucide-react';
import {
  BannerImage,
  ErrorState,
  ForbiddenState,
  LoadingState,
} from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import { formatDate } from '@/lib/utils/date';
import { sanitizeUrl } from '@/lib/utils/url';
import type { ApiError } from '@/types/api';
import { useGetTicketQuery, useGetTicketQrQuery } from '../api/ticketsApi';
import { TicketQr } from './TicketQr';

export interface TicketDetailViewProps {
  ticketId: string;
}

const ACTION_CLASS =
  'flex w-full items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-5 py-3 font-mono text-[0.7rem] font-bold uppercase tracking-wider text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]';

/**
 * Renders a labelled value inside the digital pass detail grid.
 *
 * @param {{ label: string; value?: string | null }} props Label and optional value
 * @returns {React.ReactElement} Detail grid cell
 */
function DetailItem({ label, value }: { label: string; value?: string | null }): React.ReactElement {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
        {label}
      </span>
      <strong className="text-sm font-semibold text-[var(--fg)]">{value || '—'}</strong>
    </div>
  );
}

/**
 * Downloads a minimal iCalendar file for the pass using only event timestamps already returned by the API.
 *
 * @param {string} title Event title used as the calendar summary
 * @param {string} location Event location used as the calendar location
 * @param {string} startAt Event start timestamp
 * @param {string} [endAt] Event end timestamp
 * @param {string} ticketCode Ticket code used for the file name and description
 * @returns {void}
 */
function downloadCalendarEvent(
  title: string,
  location: string,
  startAt: string,
  endAt: string | undefined,
  ticketCode: string
): void {
  const toIcsDate = (value: string) =>
    new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const escapeIcs = (value: string) => value.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rally//Ticket Pass//EN',
    'BEGIN:VEVENT',
    `UID:${ticketCode}@rally`,
    `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
    `DTSTART:${toIcsDate(startAt)}`,
    `DTEND:${toIcsDate(endAt || startAt)}`,
    `SUMMARY:${escapeIcs(title)}`,
    `LOCATION:${escapeIcs(location)}`,
    `DESCRIPTION:${escapeIcs(`Rally ticket ${ticketCode}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `rally-ticket-${ticketCode}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Displays a single issued pass as a centered digital ticket with its backend-signed QR.
 *
 * @param {TicketDetailViewProps} props Component properties
 * @param {string} props.ticketId Ticket identifier from the route
 * @returns {React.ReactElement} Ticket detail view
 */
export function TicketDetailView({ ticketId }: TicketDetailViewProps): React.ReactElement {
  const { data: ticket, isLoading, isFetching, error, refetch } = useGetTicketQuery(ticketId, {
    skip: !ticketId,
  });

  const {
    data: qr,
    isLoading: isQrLoading,
    error: qrError,
    refetch: refetchQr,
  } = useGetTicketQrQuery(
    { ticketId, allowUsed: ticket?.status === 'USED' },
    { skip: !ticket || ticket.status === 'CANCELLED', refetchOnFocus: true }
  );

  const apiError = error as ApiError | undefined;

  if (apiError?.status === 403) {
    return (
      <ForbiddenState
        variant="inline"
        title="Ticket access restricted"
        message="Only the purchaser, the event organizer or an administrator may view this pass."
      />
    );
  }

  if (apiError?.status === 404) {
    notFound();
  }

  if (isLoading) {
    return <LoadingState variant="card" message="Loading your ticket..." />;
  }

  if (!ticket) {
    return (
      <ErrorState
        title="Ticket unavailable"
        error={apiError}
        onRetry={() => {
          void refetch();
        }}
        isRetrying={isFetching}
      />
    );
  }

  const title = ticket.event?.title || 'Event';
  const location = ticket.event?.location || '';
  const startAt = ticket.event?.startAt;
  const tierName = ticket.ticketType?.name || 'Ticket';
  const mapsUrl = location
    ? sanitizeUrl(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`)
    : null;

  return (
    <div className="attendee-page-body">
      <div className="attendee-wrap">
        <Link href={ROUTES.ATTENDEE.MY_TICKETS} className="event-back-btn">
          <ArrowLeft size={16} />
          My tickets
        </Link>

        <div className="mx-auto mt-6 max-w-md">
          <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
            <div className="relative">
              <BannerImage
                src={ticket.event?.bannerUrl}
                alt={title}
                aspectRatio="wide"
                className="rounded-none border-0"
              />
              <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/60 px-3 py-1 font-mono text-[0.65rem] uppercase tracking-wider text-white">
                {tierName}
              </span>
            </div>

            <div className="px-6 pb-6 pt-6">
              <h1 className="text-2xl font-extrabold uppercase tracking-tight text-[var(--fg)]">
                {title}
              </h1>
              <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
                <DetailItem label="Date" value={formatDate(startAt, 'EEE d MMM yyyy')} />
                <DetailItem label="Starts" value={formatDate(startAt, 'h:mm a')} />
                <DetailItem label="Ends" value={formatDate(ticket.event?.endAt, 'h:mm a')} />
                <DetailItem label="Venue" value={location} />
                <DetailItem label="Ticket" value={tierName} />
                <DetailItem label="Holder" value={ticket.attendee?.name} />
              </div>
            </div>

            <div className="flex items-center px-6" aria-hidden="true">
              <div className="-ml-9 h-5 w-5 rounded-full border border-[var(--line)] bg-[var(--bg)]" />
              <div className="flex-1 border-t border-dashed border-[var(--line)]" />
              <div className="-mr-9 h-5 w-5 rounded-full border border-[var(--line)] bg-[var(--bg)]" />
            </div>

            <div className="px-6 pb-8 pt-2">
              <TicketQr
                ticket={ticket}
                qr={qr}
                isLoading={isQrLoading}
                error={qrError}
                onRetry={() => {
                  void refetchQr();
                }}
              />
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              disabled={!startAt}
              onClick={() => {
                if (startAt) {
                  downloadCalendarEvent(title, location, startAt, ticket.event?.endAt, ticket.ticketCode);
                }
              }}
              className={ACTION_CLASS}
            >
              <CalendarDays size={15} />
              Add to calendar
            </button>
            {mapsUrl && (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={ACTION_CLASS}>
                <Navigation size={15} />
                Directions
              </a>
            )}
            <Link href={ROUTES.ATTENDEE.ORDER_DETAIL(ticket.orderId)} className={ACTION_CLASS}>
              <Receipt size={15} />
              Order {ticket.orderId}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
