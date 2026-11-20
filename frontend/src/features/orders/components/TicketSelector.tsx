'use client';

import React, { useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from '@/features/auth';
import type { TicketTypeTier } from '@/features/events';
import type { EventStatus } from '@/types/common';
import { ROUTES } from '@/lib/constants/routes';
import { resolveErrorDisplay } from '@/lib/constants/error-codes';
import { useAppDispatch } from '@/store/hooks';
import { setRedirectAfterLogin } from '@/store/slices/authSlice';
import { cn } from '@/lib/utils/cn';
import { useCreateOrderMutation } from '../api/ordersApi';
import { getTierCeiling } from '../utils/tierSelection';
import { OrderSummary } from './OrderSummary';
import { QuantityStepper } from './QuantityStepper';

export interface TicketSelectorProps {
  eventId: string;
  eventStatus: EventStatus;
  tiers: TicketTypeTier[];
  onTiersStale?: () => void;
}

/**
 * Formats a tier price using the visual convention of the ticket card.
 *
 * @param {string} price Monetary price string returned by the API
 * @returns {string} Human-readable price label
 */
function formatTierPrice(price: string): string {
  if (Number(price) === 0) {
    return 'Free';
  }
  return `ETB ${Number(price).toLocaleString()}`;
}

/**
 * Renders selectable ticket tiers, quantity control, estimated summary and the hold action.
 * Only one tier can be selected at a time; the backend remains authoritative for inventory.
 *
 * @param {TicketSelectorProps} props Event context, tiers and optional inventory refresh callback
 * @returns {React.ReactElement} Interactive ticket selection card
 */
export function TicketSelector({
  eventId,
  eventStatus,
  tiers,
  onTiersStale,
}: TicketSelectorProps): React.ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { isAuthenticated, isLoading: isSessionLoading } = useSession();
  const [createOrder, { isLoading: isCreating }] = useCreateOrderMutation();

  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const submittingRef = useRef(false);

  const isUnavailable = eventStatus === 'CLOSED' || eventStatus === 'COMPLETED';
  const selectedTier = tiers.find((tier) => tier.id === selectedTierId) ?? null;
  const isBusy = isCreating || isNavigating;

  /**
   * Sends the caller to login while preserving the current path as the return destination.
   */
  const redirectToLogin = () => {
    const next = pathname || ROUTES.EXPLORE;
    dispatch(setRedirectAfterLogin(next));
    router.push(`${ROUTES.LOGIN}?next=${encodeURIComponent(next)}`);
  };

  /**
   * Selects a single tier and resets the quantity to a usable value within its ceiling.
   *
   * @param {TicketTypeTier} tier Tier selected by the caller
   */
  const handleSelect = (tier: TicketTypeTier) => {
    if (isUnavailable || tier.available <= 0) {
      return;
    }
    const nextCeiling = getTierCeiling(tier);
    setSelectedTierId(tier.id);
    setQuantity((current) => Math.min(Math.max(current, 1), nextCeiling));
    setErrorMessage(null);
  };

  /**
   * Creates the held order and moves to its detail page.
   * A local ref latch prevents a second submission before navigation completes.
   */
  const handleSubmit = async () => {
    if (submittingRef.current || isBusy || !selectedTier || quantity < 1) {
      return;
    }
    if (!isAuthenticated) {
      redirectToLogin();
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);

    try {
      const order = await createOrder({
        ticketTypeId: selectedTier.id,
        quantity,
        eventId,
      }).unwrap();

      setIsNavigating(true);
      router.push(ROUTES.ATTENDEE.ORDER_DETAIL(order.id));
    } catch (error) {
      const resolved = resolveErrorDisplay(error);
      setErrorMessage(resolved.message);
      if (resolved.behavior === 'refetch-tiers') {
        onTiersStale?.();
      }
      submittingRef.current = false;
    }
  };

  return (
    <div className="ticket-types-list">
      {isUnavailable && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-center font-mono text-[0.72rem] uppercase tracking-wider text-[var(--muted)]"
        >
          {eventStatus === 'CLOSED'
            ? 'This event is closed for ticket sales.'
            : 'This event has ended and ticket sales are closed.'}
        </div>
      )}

      {tiers.map((tier) => {
        const soldOut = tier.available <= 0 || isUnavailable;
        const tierCeiling = getTierCeiling(tier);
        const isSelected = selectedTierId === tier.id;
        const statusClass = soldOut
          ? 'sold_out'
          : tier.available <= 20
            ? 'low_stock'
            : 'available';
        const statusLabel = soldOut
          ? 'SOLD OUT'
          : tier.available <= 20
            ? `${tier.available} LEFT`
            : `MAX ${tierCeiling} PER PERSON`;

        return (
          <div
            key={tier.id}
            className={cn(
              'ticket-type-row-item',
              soldOut && 'is-sold-out',
              isSelected && 'rounded-xl bg-[var(--bg)] px-3'
            )}
          >
            <button
              type="button"
              aria-pressed={isSelected}
              disabled={soldOut}
              onClick={() => handleSelect(tier)}
              className={cn(
                't-row-left min-w-0 flex-1 text-left',
                !soldOut && 'cursor-pointer'
              )}
            >
              <strong className="t-name">{tier.name}</strong>
              {tier.description && <span className="t-desc">{tier.description}</span>}
            </button>

            <div className="t-row-right">
              <span className="t-price">{formatTierPrice(tier.price)}</span>
              <span className={cn('t-status-chip', statusClass)}>{statusLabel}</span>
              {isSelected && !soldOut && (
                <QuantityStepper
                  value={quantity}
                  max={tierCeiling}
                  disabled={isBusy}
                  onChange={setQuantity}
                />
              )}
            </div>
          </div>
        );
      })}

      <OrderSummary tier={selectedTier} quantity={quantity} />

      {!isSessionLoading && !isAuthenticated && (
        <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-center">
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.08em] text-[var(--muted)]">
            Log in to reserve tickets. We will bring you back here after sign in.
          </p>
          <button
            type="button"
            onClick={redirectToLogin}
            className="mt-2 font-mono text-[0.72rem] uppercase tracking-[0.1em] text-[var(--fg)] underline underline-offset-4"
          >
            Log in to continue
          </button>
        </div>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-[#ff6b6b]/40 bg-[#ff6b6b]/10 p-3 font-mono text-[0.72rem] leading-relaxed text-[#ff6b6b]"
        >
          {errorMessage}
        </p>
      )}

      <button
        type="button"
        disabled={isUnavailable || !selectedTier || quantity < 1 || isBusy}
        onClick={handleSubmit}
        className="get-tickets-action-btn"
      >
        {isUnavailable
          ? eventStatus === 'CLOSED'
            ? 'SOLD OUT'
            : 'EVENT ENDED'
          : isCreating
            ? 'RESERVING...'
            : isNavigating
              ? 'CONTINUING...'
              : 'GET TICKETS'}
      </button>
    </div>
  );
}
