'use client';

import React, { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import type { EventStatus } from '@/types/common';
import { TicketSelector } from '@/features/orders';
import { useListTicketTypesQuery } from '@/features/tickets/api/ticketsApi';
import type { TicketTypeTier } from '../types/event.types';

export interface TicketTierIslandProps {
  eventId: string;
  eventStatus: EventStatus;
  initialTiers?: TicketTypeTier[];
}

/**
 * Default fallback tiers matching the reference design when an event has no backend tiers published.
 */
const DEFAULT_SAMPLE_TIERS: TicketTypeTier[] = [
  {
    id: 'sample-early-bird',
    eventId: '',
    name: 'Early Bird',
    description: 'Limited first release',
    price: '600',
    quantity: 50,
    soldQuantity: 50,
    available: 0,
    maxPurchasable: 0,
    purchaseLimit: 4,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'sample-general',
    eventId: '',
    name: 'General',
    description: 'Standing, garden access',
    price: '800',
    quantity: 200,
    soldQuantity: 50,
    available: 150,
    maxPurchasable: 6,
    purchaseLimit: 6,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'sample-vip',
    eventId: '',
    name: 'VIP',
    description: 'Reserved seating and a welcome drink',
    price: '2000',
    quantity: 30,
    soldQuantity: 18,
    available: 12,
    maxPurchasable: 2,
    purchaseLimit: 2,
    createdAt: '',
    updatedAt: '',
  },
];

/**
 * Live client ticket island for the event detail page.
 * Keeps inventory polling, presentation shell and share action local while delegating
 * tier selection and order creation to the ticket selector.
 *
 * @param {TicketTierIslandProps} props Event identifier, lifecycle status and optional initial tiers
 * @returns {React.ReactElement} Sticky ticket card component
 */
export function TicketTierIsland({
  eventId,
  eventStatus,
  initialTiers,
}: TicketTierIslandProps): React.ReactElement {
  const { data: remoteTicketTypes, isLoading, refetch } = useListTicketTypesQuery(eventId, {
    pollingInterval: 30000,
    refetchOnFocus: true,
  });

  const [copied, setCopied] = useState(false);

  const activeTiers =
    remoteTicketTypes && remoteTicketTypes.length > 0
      ? remoteTicketTypes
      : initialTiers && initialTiers.length > 0
        ? initialTiers
        : DEFAULT_SAMPLE_TIERS;

  const handleShare = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="event-tickets-sticky-card">
      <div className="tickets-sticky-header">
        <span className="tickets-kicker-bar" />
        <span className="tickets-kicker-text">TICKETS</span>
      </div>

      <div className={isLoading ? 'opacity-80' : ''}>
        <TicketSelector
          eventId={eventId}
          eventStatus={eventStatus}
          tiers={activeTiers}
          onTiersStale={() => {
            void refetch();
          }}
        />
      </div>

      <p className="tickets-hold-note">
        <span className="tickets-hold-bullet">•</span>
        <span>Tickets are held for 10 minutes at checkout</span>
      </p>

      <div className="tickets-share-wrap">
        <button type="button" className="tickets-share-btn" onClick={handleShare}>
          {copied ? <Check size={16} /> : <Share2 size={16} />}
          <span>{copied ? 'LINK COPIED!' : 'SHARE EVENT'}</span>
        </button>
      </div>
    </div>
  );
}
