'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Ticket,
} from 'lucide-react';
import { PayButton } from '@/features/payments';
import { ROUTES } from '@/lib/constants/routes';
import { formatDateTimeRange } from '@/lib/utils/date';
import { formatMoney } from '@/lib/utils/money';
import { useHoldCountdown } from '../hooks/useHoldCountdown';
import type { Order, OrderViewState } from '../types/order.types';
import { HoldCountdown } from './HoldCountdown';

export interface OrderStatusPanelProps {
  order: Order;
  viewState: OrderViewState;
  hasTimedOut?: boolean;
  onOrderExpire?: () => void;
}

const STATE_HEADINGS: Record<OrderViewState, string> = {
  awaiting_payment: 'COMPLETE YOUR ORDER.',
  confirming: 'CONFIRMING YOUR PAYMENT.',
  paid: 'YOUR TICKETS ARE READY.',
  expired: 'YOUR HOLD HAS EXPIRED.',
  payment_failed: 'PAYMENT NOT COMPLETED.',
  unconfirmed: 'PAYMENT NEEDS REVIEW.',
};

/**
 * Renders the order detail for a single presentation state.
 * All displayed values come from the backend order payload, including tickets and payment status.
 *
 * @param {OrderStatusPanelProps} props Order payload and derived presentation state
 * @returns {React.ReactElement} Order status presentation
 */
export function OrderStatusPanel({
  order,
  viewState,
  hasTimedOut = false,
  onOrderExpire,
}: OrderStatusPanelProps): React.ReactElement {
  const { secondsLeft } = useHoldCountdown({
    expiresAt: order.expiresAt,
    remainingHoldSeconds: order.remainingHoldSeconds,
    enabled: viewState === 'awaiting_payment' || viewState === 'payment_failed',
    onExpire: onOrderExpire,
  });

  const event = order.ticketType?.event;
  const eventId = order.ticketType?.eventId;
  const eventRange =
    event?.startAt && event.endAt ? formatDateTimeRange(event.startAt, event.endAt) : null;

  return (
    <div className="checkout-card !max-w-none">
      <div className="checkout-card-top">
        <div className="flex items-center gap-2">
          <span className="tickets-kicker-bar" />
          <span className="tickets-kicker-text">ORDER</span>
        </div>
        <span className="font-mono text-[0.7rem] uppercase tracking-wider text-[var(--muted)]">
          #{order.id.slice(0, 8)}
        </span>
      </div>

      <h2 className="checkout-event-title">{STATE_HEADINGS[viewState]}</h2>

      <div className="checkout-price-breakdown !mt-0">
        <div className="price-row">
          <span>Event</span>
          <span className="text-right">{event?.title ?? 'Event details unavailable'}</span>
        </div>
        {eventRange && (
          <div className="price-row">
            <span>When</span>
            <span className="text-right">{eventRange}</span>
          </div>
        )}
        {event?.location && (
          <div className="price-row">
            <span>Venue</span>
            <span className="text-right">{event.location}</span>
          </div>
        )}
        <div className="price-row">
          <span>Tickets</span>
          <span className="text-right font-mono">
            {order.quantity} × {order.ticketType?.name ?? 'Ticket'}
          </span>
        </div>
        <div className="price-row total">
          <span>Total</span>
          <strong className="font-mono">{formatMoney(order.totalAmount)}</strong>
        </div>
      </div>

      {viewState === 'awaiting_payment' && (
        <div className="grid gap-3">
          <HoldCountdown seconds={secondsLeft} />
          <PayButton orderId={order.id} amount={order.totalAmount} />
          <p className="checkout-card-foot">
            Payments verified directly with Chapa
          </p>
        </div>
      )}

      {viewState === 'confirming' &&
        (hasTimedOut ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-6 text-center">
            <ShieldAlert className="h-8 w-8 text-[var(--muted)]" />
            <p className="font-mono text-xs leading-relaxed tracking-wider text-[var(--muted)]">
              Still confirming. We&apos;ll email you; you can also check My orders.
            </p>
            <Link
              href={ROUTES.ATTENDEE.ORDERS}
              className="get-tickets-action-btn !mb-0"
            >
              MY ORDERS
            </Link>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-6 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--muted)]" />
            <p className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
              Your payment is being verified with Chapa. Keep this page open; it updates on its own.
            </p>
          </div>
        ))}

      {viewState === 'paid' && (
        <div className="grid gap-4">
          <div className="flex flex-col items-center gap-2 text-center text-[var(--good)]">
            <CheckCircle2 size={40} />
            <p className="font-mono text-xs uppercase tracking-wider">
              Payment confirmed by Chapa
            </p>
          </div>
          {order.tickets && order.tickets.length > 0 && (
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
              <span className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-[var(--muted)]">
                Issued tickets
              </span>
              <ul className="mt-2 grid gap-2">
                {order.tickets.map((ticket) => (
                  <li
                    key={ticket.id}
                    className="flex items-center gap-2 font-mono text-xs text-[var(--fg)]"
                  >
                    <Ticket size={14} />
                    {ticket.ticketCode}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link
            href={ROUTES.ATTENDEE.MY_TICKETS}
            className="get-tickets-action-btn !mb-0 text-center"
          >
            VIEW MY TICKETS
          </Link>
        </div>
      )}

      {viewState === 'expired' && (
        <div className="flex flex-col items-center gap-4 text-center">
          <AlertTriangle className="h-8 w-8 text-[#ff9a2e]" />
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            The 10-minute hold ended, so these tickets were returned to sale. You have not been
            charged.
          </p>
          <Link
            href={eventId ? ROUTES.EVENT_DETAIL(eventId) : ROUTES.EXPLORE}
            className="get-tickets-action-btn !mb-0 inline-flex items-center justify-center gap-2"
          >
            <ArrowLeft size={14} />
            START OVER
          </Link>
        </div>
      )}

      {viewState === 'payment_failed' && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#ff6b6b]/30 bg-[#ff6b6b]/5 p-6 text-center">
          <ShieldAlert className="h-8 w-8 text-[#ff6b6b]" />
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            Chapa did not complete this payment. Your tickets are still held while the countdown is
            running, so you can try again.
          </p>
          <PayButton orderId={order.id} amount={order.totalAmount} />
        </div>
      )}

      {viewState === 'unconfirmed' && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-6 text-center">
          <ShieldAlert className="h-8 w-8 text-[var(--muted)]" />
          <p className="font-mono text-xs leading-relaxed tracking-wider text-[var(--muted)]">
            We received your payment but could not confirm your tickets. Contact support with order{' '}
            {order.id}.
          </p>
        </div>
      )}
    </div>
  );
}
