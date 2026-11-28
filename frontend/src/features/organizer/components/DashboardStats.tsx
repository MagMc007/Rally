import React from 'react';
import { CalendarDays, DollarSign, Ticket, TrendingUp } from 'lucide-react';
import { Money } from '@/components/shared/Money';
import type { OrganizerDashboardData } from '../types/report.types';

export interface DashboardStatsProps {
  data: OrganizerDashboardData;
}

/**
 * Renders the organizer's cross-event totals using only backend aggregates.
 * Monetary values stay decimal strings and are formatted by Money.
 *
 * @param {DashboardStatsProps} props Component properties containing dashboard data
 * @returns {React.ReactElement} Four-stat summary grid
 */
export function DashboardStats({ data }: DashboardStatsProps): React.ReactElement {
  const stats = [
    {
      label: 'Gross Revenue',
      icon: DollarSign,
      value: <Money amount={data.financials.grossRevenue} includeFree={false} />,
      hint: 'Across all of your events',
      accent: true,
    },
    {
      label: 'Net Revenue',
      icon: TrendingUp,
      value: <Money amount={data.financials.netRevenue} includeFree={false} />,
      hint: 'After platform fees',
      accent: true,
    },
    {
      label: 'Tickets Sold',
      icon: Ticket,
      value: data.totalTicketsSold.toLocaleString(),
      hint: 'Total issued tickets',
      accent: false,
    },
    {
      label: 'Upcoming Events',
      icon: CalendarDays,
      value: data.upcomingEventsCount.toLocaleString(),
      hint: 'Scheduled to start later',
      accent: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map(({ label, icon: Icon, value, hint, accent }) => (
        <div
          key={label}
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-2"
        >
          <span className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
            <Icon size={13} className={accent ? 'text-emerald-400' : 'text-sky-400'} />
            {label}
          </span>
          <div className="text-2xl font-mono font-extrabold text-[var(--fg)]">{value}</div>
          <span className="block text-[11px] font-mono text-[var(--muted)]">{hint}</span>
        </div>
      ))}
    </div>
  );
}
