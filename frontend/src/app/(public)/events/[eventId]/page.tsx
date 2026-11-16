import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { serverFetch } from '@/lib/api/server';
import { EventHeader } from '@/features/events/components/EventHeader';
import { OrganizerCard } from '@/features/events/components/OrganizerCard';
import { TicketTierIsland } from '@/features/events/components/TicketTierIsland';
import type { EventDetail } from '@/features/events/types';

export interface EventDetailPageProps {
  params: Promise<{ eventId: string }>;
}

/**
 * Generates dynamic SEO and OpenGraph metadata based on the server-fetched event record.
 *
 * @param {EventDetailPageProps} props Page properties containing route parameters
 * @returns {Promise<Metadata>} Metadata configuration for search and social sharing
 */
export async function generateMetadata({
  params,
}: EventDetailPageProps): Promise<Metadata> {
  const { eventId } = await params;

  try {
    const event = await serverFetch<EventDetail>(`/api/events/${eventId}`, {
      revalidate: 60,
    });

    if (!event || event.moderationStatus === 'REMOVED') {
      return {
        title: 'Event Not Found — Rally',
      };
    }

    return {
      title: `${event.title} — Rally Ethiopia`,
      description:
        event.description?.slice(0, 160) ||
        `Get tickets for ${event.title} in ${event.city || 'Addis Ababa'}. Verified digital ticketing on Rally.`,
      openGraph: {
        title: event.title,
        description: event.description || `Event details for ${event.title}`,
        images: event.bannerUrl ? [{ url: event.bannerUrl }] : [],
      },
    };
  } catch {
    return {
      title: 'Event Details — Rally',
    };
  }
}

/**
 * Server Component presenting the detailed event view, hero banner, logistical facts,
 * host projection, admission policies, and embedding the live Client Ticket Tier Island.
 *
 * @param {EventDetailPageProps} props Route parameters containing event UUID
 * @returns {Promise<React.ReactElement>} Event detail page view
 */
export default async function EventDetailPage({
  params,
}: EventDetailPageProps): Promise<React.ReactElement> {
  const { eventId } = await params;

  let event: EventDetail;
  try {
    event = await serverFetch<EventDetail>(`/api/events/${eventId}`, {
      revalidate: 60,
    });
  } catch {
    notFound();
  }

  if (!event || event.moderationStatus === 'REMOVED') {
    notFound();
  }

  return (
    <div className="wrap py-6 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Event Hero, Logistics, Description, Policies (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Cover Hero Banner & Key Facts */}
          <EventHeader event={event} />

          {/* About Event Description */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-4 shadow-sm">
            <h2 className="text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
              About This Event
            </h2>
            <div className="text-sm sm:text-base text-[var(--muted)] leading-relaxed whitespace-pre-line font-sans">
              {event.description || 'No detailed event description provided by the organizer.'}
            </div>

            {/* Public Organizer Projection */}
            <OrganizerCard organizer={event.organizer} />
          </div>

          {/* Admission & Ticketing Policies */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-3 shadow-sm">
            <h3 className="text-base font-bold font-display uppercase tracking-tight text-[var(--fg)] flex items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-400" />
              <span>Event Policies & Admission Rules</span>
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--muted)] list-disc pl-5 leading-relaxed">
              <li>Digital ticket QR code must be presented on your mobile device at the venue gate for check-in.</li>
              <li>Reserved tickets are held for 10 minutes during checkout to ensure fair inventory distribution.</li>
              <li>All confirmed ticket sales are non-refundable unless the event is officially cancelled by the organizer.</li>
              <li>Admission is strictly subject to the event organizer’s venue safety and age guidelines.</li>
            </ul>
          </div>
        </div>

        {/* Right Column: Live Ticket Tier Island (5 cols) */}
        <div className="lg:col-span-5 sticky top-24 space-y-4">
          <TicketTierIsland eventId={event.id} eventStatus={event.status} />
        </div>
      </div>
    </div>
  );
}

