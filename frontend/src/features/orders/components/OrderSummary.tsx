'use client';

import React from 'react';
import type { TicketTypeTier } from '@/features/events';
import { formatMoney, formatSubtotal } from '@/lib/utils/money';

export interface OrderSummaryProps {
  tier: TicketTypeTier | null;
  quantity: number;
}

/**
 * Shows the estimated cost of the current ticket selection.
 * The backend replaces this preview with the authoritative total when the order is created.
 *
 * @param {OrderSummaryProps} props Selected tier and requested quantity
 * @returns {React.ReactElement} Price breakdown with an explicitly estimated total
 */
export function OrderSummary({ tier, quantity }: OrderSummaryProps): React.ReactElement {
  const hasSelection = tier !== null && quantity > 0;
  const lineTotal = hasSelection
    ? formatSubtotal(tier.price, quantity)
    : formatMoney(0, { includeFree: false });

  return (
    <div className="mt-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="h-[3px] w-6 rounded-full bg-[var(--rainbow)]" />
        <span className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-[var(--muted)]">
          Order summary
        </span>
      </div>

      <div className="checkout-price-breakdown !mt-0 !border-t-0 !pb-2">
        <div className="price-row">
          <span>{hasSelection ? `${quantity} × ${tier.name}` : 'No tickets selected'}</span>
          <span className="font-mono">{lineTotal}</span>
        </div>
        <div className="price-row">
          <span>Checkout processing</span>
          <span className="font-mono">ETB 0</span>
        </div>
        <div className="price-row total">
          <span>Estimated total</span>
          <strong className="font-mono">{lineTotal}</strong>
        </div>
      </div>

      <p className="mt-3 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[var(--muted)]">
        Final total is confirmed when your order is created
      </p>
    </div>
  );
}
