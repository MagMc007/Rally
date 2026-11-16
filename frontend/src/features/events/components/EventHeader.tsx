import React from 'react';
import Link from 'next/link';
import { Calendar, Clock, MapPin, ArrowLeft } from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';
import { formatDate } from '@/lib/utils/date';
import type { EventDetail } from '../types/event.types';

export interface EventHeaderProps {
  event: EventDetail;
}

/**
 * Event detail hero header rendering back link, widescreen banner with title and category overlay,
 * and the 3-column metadata quick strip (date, start time, venue).
 *
 * @param {EventHeaderProps} props Component properties containing event details
 * @returns {React.ReactElement} Detail hero header and metadata summary strip
 */
export function EventHeader({ event }: EventHeaderProps): React.ReactElement {
  const formattedDate = formatDate(event.startAt, 'EEE d MMM yyyy');
  const startTime = formatDate(event.startAt, 'h:mm a');
  const startDate = new Date(event.startAt);
  const doorsTime = !isNaN(startDate.getTime())
    ? formatDate(new Date(startDate.getTime() - 60 * 60 * 1000), 'h:mm a')
    : null;
  const formattedStarts = doorsTime && startTime ? `${startTime} · doors ${doorsTime}` : (startTime || 'TBD');

  const venueDisplay = [event.venue, event.city].filter(Boolean).join(', ') || event.location || 'Addis Ababa';

  return (
    <>
      {/* Back button */}
      <div className="event-details-back-bar">
        <Link href={ROUTES.EXPLORE} className="event-back-btn">
          <ArrowLeft size={16} />
          <span>ALL EVENTS</span>
        </Link>
      </div>

      {/* Widescreen Banner */}
      <div
        className="event-hero-banner"
        style={{
          backgroundImage: event.bannerUrl ? `url('${event.bannerUrl}')` : undefined,
          background: event.bannerUrl
            ? undefined
            : 'radial-gradient(ellipse at 30% 20%, #3a1c71 0%, #1e1035 60%, #0d0614 100%)',
        }}
      >
        <div className="event-hero-banner-overlay">
          {event.category && (
            <span className="event-hero-cat-tag">{event.category}</span>
          )}
          <h1 className="event-hero-title">{event.title}</h1>
        </div>
      </div>

      {/* Metadata quick strip */}
      <div className="event-meta-summary-strip">
        <div className="meta-summary-item">
          <span className="meta-summary-label">
            <Calendar size={14} /> DATE
          </span>
          <strong className="meta-summary-val">{formattedDate}</strong>
        </div>

        <div className="meta-summary-item">
          <span className="meta-summary-label">
            <Clock size={14} /> STARTS
          </span>
          <strong className="meta-summary-val">{formattedStarts}</strong>
        </div>

        <div className="meta-summary-item">
          <span className="meta-summary-label">
            <MapPin size={14} /> VENUE
          </span>
          <strong className="meta-summary-val">{venueDisplay}</strong>
        </div>
      </div>
    </>
  );
}
