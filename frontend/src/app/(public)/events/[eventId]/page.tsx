import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { serverFetch } from '@/lib/api/server';
import { EventHeader } from '@/features/events/components/EventHeader';
import { TicketTierIsland } from '@/features/events/components/TicketTierIsland';
import type { EventDetail, TicketTypeTier } from '@/features/events/types';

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

    const description =
      event.description?.slice(0, 160) ||
      `Get tickets for ${event.title} in ${event.city || 'Addis Ababa'}. Verified digital ticketing on Rally.`;

    return {
      title: `${event.title} — Rally Ethiopia`,
      description,
      alternates: {
        canonical: `/events/${event.id}`,
      },
      openGraph: {
        title: event.title,
        description,
        url: `/events/${event.id}`,
        type: 'website',
        images: event.bannerUrl ? [{ url: event.bannerUrl, alt: event.title }] : [],
      },
      twitter: {
        card: event.bannerUrl ? 'summary_large_image' : 'summary',
        title: event.title,
        description,
        images: event.bannerUrl ? [event.bannerUrl] : [],
      },
    };
  } catch {
    return {
      title: 'Event Details — Rally',
    };
  }
}

/**
 * Server Component presenting the detailed event view matching the draft UI.
 * Displays widescreen cover imagery, logistical facts, split 2-column layout with
 * About description, host attribution, and sticky live Ticket Tier Island.
 * Note: Location card section is excluded as explicitly specified.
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

  const hostName = event.organizer?.name || 'Organizer';

  const initialTiers: TicketTypeTier[] = (event.ticketTypesSummary || []).map((tts) => ({
    id: tts.id,
    eventId: event.id,
    name: tts.name,
    description: null,
    price: tts.price,
    quantity: tts.available,
    soldQuantity: 0,
    available: tts.available,
    maxPurchasable: Math.max(0, Math.min(tts.available, 10)),
    purchaseLimit: null,
    createdAt: event.createdAt,
    updatedAt: event.createdAt,
  }));

  const eventTags = (event as { tags?: string[] }).tags;

  return (
    <div className="attendee-page-body">
      <div className="attendee-wrap">
        {/* Back Link, Hero Banner & Metadata Strip */}
        <EventHeader event={event} />

        {/* Split Content & Sticky Tickets Card */}
        <div className="event-details-split-layout">
          {/* Left Column: About & Host Footnote (Location card excluded per requirements) */}
          <div className="event-details-left-col">
            <section className="event-section-block">
              <h1 className="event-section-heading">ABOUT</h1>
              <div className="event-desc-paragraphs">
                {event.description ? (
                  event.description.split('\n\n').map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))
                ) : (
                  <p>No description provided for this event.</p>
                )}
              </div>

              {/* Tags if present */}
              {Array.isArray(eventTags) && eventTags.length > 0 && (
                <div className="event-pill-tags-list">
                  {eventTags.map((tag) => (
                    <span key={tag} className="event-tag-pill">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Hosted by Footnote */}
            <div className="event-host-footnote">
              <span>Hosted by <strong>{hostName}</strong></span>
            </div>
          </div>

          {/* Right Column: Sticky Tickets Card */}
          <div className="event-details-right-col">
            <TicketTierIsland
              eventId={event.id}
              eventStatus={event.status}
              initialTiers={initialTiers.length > 0 ? initialTiers : undefined}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
