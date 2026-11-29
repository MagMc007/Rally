'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/constants/routes';
import { useGetAdminTransactionDetailQuery } from '../api/adminApi';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { TransactionDetail } from './TransactionDetail';

/**
 * Full transaction inspection screen.
 *
 * @returns {React.ReactElement} Transaction detail view
 */
export function AdminTransactionDetailView(): React.ReactElement {
  const params = useParams();
  const transactionId = params.transactionId as string;
  const { data, isLoading, error, refetch } = useGetAdminTransactionDetailQuery(transactionId);

  return (
    <AdminPageShell
      title="Transaction Detail"
      kicker="Payment Inspection"
      description="Payment, order, buyer, event and issued ticket information for one transaction."
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href={ROUTES.ADMIN.TRANSACTIONS}>Back to transactions</Link>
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
        emptyTitle="Transaction unavailable"
        emptyDescription="This payment record could not be found."
      >
        {data ? <TransactionDetail transaction={data} /> : null}
      </AdminStateBoundary>
    </AdminPageShell>
  );
}
