import React from 'react';
import { Button } from '@/components/ui/button';
import { DataTable, Money, Pagination, type Column } from '@/components/shared';
import type { PaginationMeta } from '@/types/api';
import type { AdminSettlementSummary } from '../types/admin.types';

/**
 * Props accepted by the organizer settlements table.
 */
export interface SettlementsTableProps {
  settlements: AdminSettlementSummary[];
  meta?: PaginationMeta;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onView: (organizerId: string) => void;
}

/**
 * Renders backend-computed settlement totals per organizer. Money columns are
 * display-only and no payout action is offered.
 *
 * @param {SettlementsTableProps} props Settlement rows and detail handler
 * @returns {React.ReactElement} Settlements table
 */
export function SettlementsTable({
  settlements,
  meta,
  isLoading = false,
  onPageChange,
  onView,
}: SettlementsTableProps): React.ReactElement {
  const columns: Column<AdminSettlementSummary>[] = [
    {
      header: 'Organizer',
      cell: (settlement) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-bold text-sm text-[var(--fg)]">{settlement.organizer.name}</span>
          {settlement.organizer.businessName && (
            <span className="font-mono text-[0.7rem] text-[var(--muted)]">
              {settlement.organizer.businessName}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Completed events',
      cell: (settlement) => (
        <span className="font-mono text-xs text-[var(--muted)]">
          {settlement.completedEventsCount}
        </span>
      ),
    },
    {
      header: 'Successful payments',
      cell: (settlement) => (
        <span className="font-mono text-xs text-[var(--muted)]">
          {settlement.successfulPaymentsCount}
        </span>
      ),
    },
    {
      header: 'Gross sales',
      cell: (settlement) => <Money amount={settlement.grossSales} includeFree={false} />,
    },
    {
      header: 'Platform fees',
      cell: (settlement) => <Money amount={settlement.platformFees} includeFree={false} />,
    },
    {
      header: 'Net sales',
      cell: (settlement) => <Money amount={settlement.netSales} includeFree={false} />,
    },
    {
      header: 'Net payable',
      cell: (settlement) => (
        <Money
          amount={settlement.netPayableBalance}
          includeFree={false}
          className="font-bold"
        />
      ),
    },
    {
      header: 'Actions',
      cell: (settlement) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-mono text-[0.65rem] uppercase"
          onClick={() => onView(settlement.organizer.id)}
        >
          Breakdown
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <DataTable
        columns={columns}
        data={settlements}
        isLoading={isLoading}
        emptyTitle="No organizers found"
        emptyDescription="Organizers with completed events will appear here."
      />
      {meta && onPageChange && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
