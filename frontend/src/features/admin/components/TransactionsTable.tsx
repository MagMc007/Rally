import React from 'react';
import { Button } from '@/components/ui/button';
import {
  CopyButton,
  DataTable,
  Money,
  Pagination,
  StatusBadge,
  type Column,
} from '@/components/shared';
import { formatDate } from '@/lib/utils/date';
import type { PaginationMeta } from '@/types/api';
import type { AdminTransaction } from '../types/admin.types';

/**
 * Props accepted by the platform transaction ledger table.
 */
export interface TransactionsTableProps {
  transactions: AdminTransaction[];
  meta?: PaginationMeta;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onOpen: (transactionId: string) => void;
}

/**
 * Renders payment rows using only backend-provided monetary strings. Fee and
 * net columns are displayed as returned; no client-side calculation is done.
 *
 * @param {TransactionsTableProps} props Transaction rows and detail handler
 * @returns {React.ReactElement} Transaction ledger table
 */
export function TransactionsTable({
  transactions,
  meta,
  isLoading = false,
  onPageChange,
  onOpen,
}: TransactionsTableProps): React.ReactElement {
  const columns: Column<AdminTransaction>[] = [
    {
      header: 'Reference',
      cell: (transaction) => (
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-xs text-[var(--fg)]">
            {transaction.transactionId}
          </span>
          <CopyButton value={transaction.transactionId} label="Copy transaction reference" />
        </div>
      ),
    },
    {
      header: 'Customer',
      cell: (transaction) => (
        <span className="text-xs text-[var(--muted)]">
          {transaction.order?.user?.name ?? 'Unknown'}
        </span>
      ),
    },
    {
      header: 'Event',
      cell: (transaction) => (
        <span className="max-w-[14rem] truncate text-xs text-[var(--muted)]">
          {transaction.order?.ticketType?.event?.title ?? 'Unavailable'}
        </span>
      ),
    },
    {
      header: 'Amount',
      cell: (transaction) => <Money amount={transaction.amount} includeFree={false} />,
    },
    {
      header: 'Platform fee',
      cell: (transaction) => <Money amount={transaction.platformFee} includeFree={false} />,
    },
    {
      header: 'Organizer amount',
      cell: (transaction) => <Money amount={transaction.organizerAmount} includeFree={false} />,
    },
    {
      header: 'Status',
      cell: (transaction) => <StatusBadge status={transaction.status} type="payment" />,
    },
    {
      header: 'Paid at',
      cell: (transaction) => (
        <span className="font-mono text-[0.7rem] text-[var(--muted)]">
          {transaction.paidAt ? formatDate(transaction.paidAt, 'MMM d, yyyy') : '—'}
        </span>
      ),
    },
    {
      header: 'Actions',
      cell: (transaction) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-mono text-[0.65rem] uppercase"
          onClick={() => onOpen(transaction.id)}
        >
          Details
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <DataTable
        columns={columns}
        data={transactions}
        isLoading={isLoading}
        emptyTitle="No transactions found"
        emptyDescription="Transactions matching the selected filters will appear here."
      />
      {meta && onPageChange && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
