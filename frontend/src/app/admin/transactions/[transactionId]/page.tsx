import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminTransactionDetailView } from '@/features/admin/components/AdminTransactionDetailView';

export const metadata = {
  title: 'Transaction Detail | Rally',
};

/**
 * Single transaction inspection route shell.
 *
 * @returns {React.ReactElement} Transaction detail page
 */
export default function AdminTransactionDetailPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading transaction..." />}>
      <AdminTransactionDetailView />
    </Suspense>
  );
}
