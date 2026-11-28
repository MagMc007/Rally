import React from 'react';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { Money } from '@/components/shared/Money';
import type { EventSalesTier } from '../types/report.types';

export interface SalesTierTableProps {
  tiers: EventSalesTier[];
  isLoading?: boolean;
}

/**
 * Renders per-tier capacity and sales figures returned by the sales endpoint.
 *
 * @param {SalesTierTableProps} props Tier rows and loading state
 * @returns {React.ReactElement} Tier breakdown table
 */
export function SalesTierTable({ tiers, isLoading = false }: SalesTierTableProps): React.ReactElement {
  const columns: Column<EventSalesTier>[] = [
    {
      header: 'Tier',
      cell: (tier) => (
        <span className="font-bold text-sm text-[var(--fg)]">{tier.name}</span>
      ),
    },
    {
      header: 'Price',
      cell: (tier) => <Money amount={tier.price} includeFree={false} />,
    },
    {
      header: 'Capacity',
      cell: (tier) => tier.capacity.toLocaleString(),
    },
    {
      header: 'Sold',
      cell: (tier) => tier.soldQuantity.toLocaleString(),
    },
    {
      header: 'Remaining',
      cell: (tier) => tier.remainingQuantity.toLocaleString(),
    },
  ];

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 space-y-5">
      <h4 className="font-display font-extrabold text-sm uppercase tracking-tight text-[var(--fg)]">
        Tickets Sold Per Tier
      </h4>
      <DataTable
        columns={columns}
        data={tiers}
        isLoading={isLoading}
        keyExtractor={(tier) => tier.id}
        emptyTitle="No ticket tiers"
        emptyDescription="This event has no ticket tiers configured yet."
      />
    </section>
  );
}
