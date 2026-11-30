import React from 'react';
import { Card } from '@/components/ui/card';
import { DataTable, Money, type Column } from '@/components/shared';
import { formatDate } from '@/lib/utils/date';
import type { PlatformFeeData, PlatformFeeHistoryEntry } from '../types/admin.types';

/**
 * Props accepted by the platform fee overview card.
 */
export interface PlatformFeeCardProps {
  data: PlatformFeeData;
  isLoading?: boolean;
}

/**
 * Displays the active commission rate, backend-collected total and adjustment
 * history. The rate is a percentage, not a monetary amount.
 *
 * @param {PlatformFeeCardProps} props Fee configuration and loading state
 * @returns {React.ReactElement} Platform fee overview
 */
export function PlatformFeeCard({ data, isLoading = false }: PlatformFeeCardProps): React.ReactElement {
  const columns: Column<PlatformFeeHistoryEntry>[] = [
    {
      header: 'Rate',
      cell: (entry) => (
        <span className="font-mono font-bold text-sm text-[var(--fg)]">{entry.feePercent}%</span>
      ),
    },
    {
      header: 'Effective from',
      cell: (entry) => (
        <span className="font-mono text-xs text-[var(--muted)]">
          {formatDate(entry.effectiveFrom, 'MMM d, yyyy HH:mm')}
        </span>
      ),
    },
    {
      header: 'Reason',
      cell: (entry) => (
        <span className="text-xs text-[var(--muted)]">{entry.reason ?? 'Not provided'}</span>
      ),
    },
    {
      header: 'Changed by',
      cell: (entry) => (
        <span className="text-xs text-[var(--fg)]">{entry.changedBy?.name ?? 'System'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-1">
            <span className="block font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
              Current commission rate
            </span>
            <span className="text-3xl font-bold font-display tabular-nums text-[var(--fg)]">
              {isLoading ? '—' : `${data.currentRate}%`}
            </span>
          </div>
          <div className="space-y-1">
            <span className="block font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
              Total collected
            </span>
            <Money amount={data.totalCollected} includeFree={false} className="text-3xl font-bold font-display tabular-nums" />
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
          Adjustment history
        </h3>
        <DataTable
          columns={columns}
          data={data.history}
          isLoading={isLoading}
          emptyTitle="No adjustments recorded"
          emptyDescription="Rate changes will appear here once recorded."
        />
      </div>
    </div>
  );
}
