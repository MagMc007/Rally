import React from 'react';
import { DollarSign, Percent, TrendingUp } from 'lucide-react';
import { Money } from '@/components/shared/Money';
import type { EventSalesRevenue } from '../types/report.types';

export interface SalesSummaryProps {
  revenue: EventSalesRevenue;
}

/**
 * Displays backend-computed revenue figures without deriving or splitting money.
 *
 * @param {SalesSummaryProps} props Component properties containing the revenue payload
 * @returns {React.ReactElement} Gross, platform fee and net revenue cards
 */
export function SalesSummary({ revenue }: SalesSummaryProps): React.ReactElement {
  const cards = [
    {
      label: 'Gross Revenue',
      icon: DollarSign,
      amount: revenue.grossRevenue,
      accent: true,
    },
    {
      label: 'Platform Fee',
      icon: Percent,
      amount: revenue.platformFees,
      accent: false,
    },
    {
      label: 'Net Revenue',
      icon: TrendingUp,
      amount: revenue.netRevenue,
      accent: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map(({ label, icon: Icon, amount, accent }) => (
        <div
          key={label}
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-2"
        >
          <span className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            <Icon size={13} className={accent ? 'text-emerald-400' : 'text-sky-400'} />
            {label}
          </span>
          <div className="text-2xl font-mono font-extrabold">
            <Money amount={amount} includeFree={false} />
          </div>
        </div>
      ))}
    </div>
  );
}
