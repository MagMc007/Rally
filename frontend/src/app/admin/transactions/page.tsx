import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminTransactionsView } from '@/features/admin/components/AdminTransactionsView';

export const metadata = {
  title: 'Platform Transactions | Rally',
};

/**
 * Transaction ledger route shell.
 *
 * @returns {React.ReactElement} Transactions page
 */
export default function AdminTransactionsPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading transaction ledger..." />}>
      <AdminTransactionsView />
    </Suspense>
  );
}
