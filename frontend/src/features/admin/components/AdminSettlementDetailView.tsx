'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/constants/routes';
import { useGetAdminSettlementDetailQuery } from '../api/adminApi';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { SettlementDetail } from './SettlementDetail';
import { parseSettlementFilters } from '../utils/adminFilters';

/**
 * Event-level settlement breakdown for one organizer.
 *
 * @returns {React.ReactElement} Settlement detail view
 */
export function AdminSettlementDetailView(): React.ReactElement {
  const params = useParams();
  const searchParams = useSearchParams();
  const organizerId = params.organizerId as string;
  const filters = useMemo(
    () => parseSettlementFilters(searchParams.toString()),
    [searchParams]
  );

  const { data, isLoading, error, refetch } = useGetAdminSettlementDetailQuery({
    id: organizerId,
    from: filters.from,
    to: filters.to,
  });

  return (
    <AdminPageShell
      title="Settlement Breakdown"
      kicker="Organizer Ledger"
      description="Event-level revenue split and payable balance for the selected period."
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href={ROUTES.ADMIN.SETTLEMENTS}>Back to settlements</Link>
        </Button>
      }
    >
      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="Settlement unavailable"
        emptyDescription="This organizer could not be found."
      >
        {data ? <SettlementDetail detail={data} /> : null}
      </AdminStateBoundary>
    </AdminPageShell>
  );
}
