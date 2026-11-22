'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, ExternalLink, Receipt, Ticket } from 'lucide-react';
import { Money, StatusBadge } from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import { formatDate } from '@/lib/utils/date';
import type { Order } from '../types/order.types';

export interface OrderCardProps {
  order: Order;
}

const ACTION_CLASS =
  'inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 font-mono text-[0.68rem] font-bold uppercase tracking-wider text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]';

/**
 * Expandable order history row showing backend amounts, status and the payment reference.
 *
 * @param {OrderCardProps} props Component properties
 * @param {Order} props.order Order returned by the API
 * @returns {React.ReactElement} Accordion order card
 */
export function OrderCard({ order }: OrderCardProps): React.ReactElement {
  const [expanded, setExpanded] = useState(false);

  const eventId = order.ticketType?.eventId;
  const eventTitle = order.ticketType?.event?.title ?? 'Event unavailable';
  const tierName = order.ticketType?.name ?? 'Ticket tier';
  const reference = order.payment?.transactionId;
  const firstTicketId = order.status === 'PAID' ? order.tickets?.[0]?.id : undefined;
  const placedAt = formatDate(order.createdAt, 'EEE d MMM yyyy, h:mm a');

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] transition-colors hover:border-[var(--fg)]/30">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
      >
        <span className="flex min-w-0 flex-col">
          <span className="mb-1 font-mono text-[0.68rem] uppercase tracking-wider text-[var(--muted)]">
            {placedAt}
          </span>
          <strong className="truncate text-base font-bold text-[var(--fg)]">{eventTitle}</strong>
          <span className="text-sm text-[var(--muted)]">
            {order.quantity} × {tierName}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-5">
          <span className="flex flex-col items-end">
            <Money amount={order.totalAmount} className="mb-1 text-sm font-bold" />
            <StatusBadge status={order.status} type="order" size="sm" />
          </span>
          <span className="text-[var(--muted)]">
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </span>
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[var(--line)] px-6 py-5">
          <div className="mb-5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm text-[var(--muted)]">
              <span>
                {order.quantity} × {tierName} @{' '}
                <Money amount={order.ticketType?.price ?? '0'} includeFree={false} />
              </span>
              <Money amount={order.totalAmount} includeFree={false} className="text-sm text-[var(--fg)]" />
            </div>
            <div className="flex items-center justify-between border-t border-[var(--line)] pt-2 text-base font-bold text-[var(--fg)]">
              <span>Total</span>
              <Money amount={order.totalAmount} includeFree={false} />
            </div>
          </div>

          <div className="mb-5 flex flex-wrap gap-x-12 gap-y-4 border-t border-[var(--line)] pt-4">
            <span className="flex flex-col">
              <span className="mb-1 font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
                Order reference
              </span>
              <span className="break-all font-mono text-xs text-[var(--fg)]">{order.id}</span>
            </span>
            <span className="flex flex-col">
              <span className="mb-1 font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
                Placed
              </span>
              <span className="font-mono text-xs text-[var(--fg)]">{placedAt}</span>
            </span>
            {reference && (
              <span className="flex flex-col">
                <span className="mb-1 font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
                  Chapa reference
                </span>
                <span className="break-all font-mono text-xs text-[var(--fg)]">{reference}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {firstTicketId && (
              <Link href={ROUTES.ATTENDEE.TICKET_DETAIL(firstTicketId)} className={ACTION_CLASS}>
                <Ticket size={14} />
                View ticket
              </Link>
            )}
            <Link href={ROUTES.ATTENDEE.ORDER_DETAIL(order.id)} className={ACTION_CLASS}>
              <Receipt size={14} />
              Order details
            </Link>
            {eventId && (
              <Link href={ROUTES.EVENT_DETAIL(eventId)} className={ACTION_CLASS}>
                <ExternalLink size={14} />
                Event page
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
