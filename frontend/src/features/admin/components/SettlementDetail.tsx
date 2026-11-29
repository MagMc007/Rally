import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  DataTable,
  EventDateTime,
  Money,
  StatusBadge,
  type Column,
} from '@/components/shared';
import type { AdminSettlementDetail, AdminSettlementEvent } from '../types/admin.types';

/**
 * Props accepted by the organizer settlement detail panel.
 */
export interface SettlementDetailProps {
  detail: AdminSettlementDetail;
}

/**
 * Shows an organizer's event-level settlement ledger and backend-computed
 * totals. Refund-derived columns and payout actions are not rendered.
 *
 * @param {SettlementDetailProps} props Organizer settlement breakdown
 * @returns {React.ReactElement} Settlement detail panel
 */
export function SettlementDetail({ detail }: SettlementDetailProps): React.ReactElement {
  const columns: Column<AdminSettlementEvent>[] = [
    {
      header: 'Event',
      cell: (event) => (
        <div className="flex flex-col gap-0.5 max-w-xs">
          <span className="font-bold text-sm text-[var(--fg)] truncate">{event.title}</span>
          <EventDateTime startAt={event.startAt} format="date-only" showIcon={false} />
        </div>
      ),
    },
    {
      header: 'Status',
      cell: (event) => <StatusBadge status={event.status} type="event" />,
    },
    {
      header: 'Eligible',
      cell: (event) => (
        <Badge variant={event.isSettlementEligible ? 'success' : 'neutral'} size="sm">
          {event.isSettlementEligible ? 'Eligible' : 'Pending'}
        </Badge>
      ),
    },
    {
      header: 'Gross sales',
      cell: (event) => <Money amount={event.grossSales} includeFree={false} />,
    },
    {
      header: 'Platform fees',
      cell: (event) => <Money amount={event.platformFees} includeFree={false} />,
    },
    {
      header: 'Net sales',
      cell: (event) => <Money amount={event.netSales} includeFree={false} />,
    },
    {
      header: 'Payable',
      cell: (event) => <Money amount={event.payableBalance} includeFree={false} />,
    },
    {
      header: 'Tiers',
      cell: (event) => (
        <span className="font-mono text-xs text-[var(--muted)]">{event.ticketTypes.length}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold font-display uppercase tracking-tight text-[var(--fg)]">
              {detail.organizer.name}
            </h2>
            {detail.organizer.businessName && (
              <p className="mt-1 text-xs font-mono text-[var(--muted)]">
                {detail.organizer.businessName}
              </p>
            )}
          </div>
          <span className="font-mono text-xs text-[var(--muted)]">
            {detail.events.length} event(s) in range
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[var(--line)] pt-6">
          <Total label="Gross sales" value={detail.totals.grossSales} />
          <Total label="Platform fees" value={detail.totals.platformFees} />
          <Total label="Net sales" value={detail.totals.netSales} />
          <Total label="Net payable" value={detail.totals.netPayableBalance} accent />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={detail.events}
        emptyTitle="No settlement events"
        emptyDescription="This organizer has no events eligible for the selected period."
      />
    </div>
  );
}

/**
 * Renders one backend-provided settlement total as money without derivation.
 *
 * @param {{ label: string; value: string; accent?: boolean }} props Total label and value
 * @returns {React.ReactElement} Labelled total
 */
function Total({ label, value, accent = false }: { label: string; value: string; accent?: boolean }): React.ReactElement {
  return (
    <div className="space-y-1">
      <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
        {label}
      </span>
      <Money amount={value} includeFree={false} className={accent ? 'font-bold' : undefined} />
    </div>
  );
}
