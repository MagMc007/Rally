'use client';

import React, { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import type { EventStatus } from '@/types/common';
import { useListTicketTypesQuery } from '../api/eventsApi';
import type { TicketTypeTier } from '../types/event.types';

export interface TicketTierIslandProps {
  eventId: string;
  eventStatus: EventStatus;
  initialTiers?: TicketTypeTier[];
}

/**
 * Default fallback tiers matching the mock specification when an event has no backend tiers published.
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
 * Live client ticket island matching the draft design specification.
 * Renders real-time ticket tier inventory, pricing, sold-out indicators,
 * checkout call-to-action, 10-minute reservation note, and copy-link share action.
 *
 * @param {TicketTierIslandProps} props Component properties containing event ID, status, and optional initial tiers
 * @returns {React.ReactElement} Sticky ticket card component
 */
export function TicketTierIsland({
  eventId,
  eventStatus,
  initialTiers,
}: TicketTierIslandProps): React.ReactElement {
  const { data: remoteTicketTypes, isLoading } = useListTicketTypesQuery(eventId, {
    pollingInterval: 30000,
    refetchOnFocus: true,
  });

  const [copied, setCopied] = useState(false);

  const isClosed = eventStatus === 'CLOSED';
  const isCompleted = eventStatus === 'COMPLETED';
  const isUnavailable = isClosed || isCompleted;

  // Prefer remote types if available; then initialTiers; then design-matching sample tiers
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
      {/* Kicker header bar */}
      <div className="tickets-sticky-header">
        <span className="tickets-kicker-bar" />
        <span className="tickets-kicker-text">TICKETS</span>
      </div>

      {/* Ticket Types List */}
      <div className={`ticket-types-list ${isLoading ? 'opacity-80' : ''}`}>
        {activeTiers.map((tier: TicketTypeTier) => {
          const isSoldOut = tier.available <= 0 || isUnavailable;
          const isLowStock = !isSoldOut && tier.available > 0 && tier.available <= 20;

          let statusClass = 'available';
          let statusLabel = 'AVAILABLE';

          if (isSoldOut) {
            statusClass = 'sold_out';
            statusLabel = 'SOLD OUT';
          } else if (isLowStock) {
            statusClass = 'low_stock';
            statusLabel = `${tier.available} LEFT`;
          }

          const formattedPrice =
            Number(tier.price) === 0
              ? 'Free'
              : `ETB ${Number(tier.price).toLocaleString()}`;

          return (
            <div
              key={tier.id}
              className={`ticket-type-row-item ${isSoldOut ? 'is-sold-out' : ''}`}
            >
              <div className="t-row-left">
                <strong className="t-name">{tier.name}</strong>
                {tier.description && (
                  <span className="t-desc">{tier.description}</span>
                )}
              </div>
              <div className="t-row-right">
                <span className="t-price">{formattedPrice}</span>
                <span className={`t-status-chip ${statusClass}`}>
                  {statusLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Primary Action Button */}
      <button
        type="button"
        disabled={isUnavailable}
        className="get-tickets-action-btn"
      >
        {isClosed ? 'SOLD OUT' : isCompleted ? 'EVENT ENDED' : 'GET TICKETS'}
      </button>

      {/* Reservation note with accented green dot */}
      <p className="tickets-hold-note">
        <span className="tickets-hold-bullet">•</span>
        <span>Tickets are held for 10 minutes at checkout</span>
      </p>

      {/* Share wrap */}
      <div className="tickets-share-wrap">
        <button
          type="button"
          className="tickets-share-btn"
          onClick={handleShare}
        >
          {copied ? <Check size={16} /> : <Share2 size={16} />}
          <span>{copied ? 'LINK COPIED!' : 'SHARE EVENT'}</span>
        </button>
      </div>
    </div>
  );
}
