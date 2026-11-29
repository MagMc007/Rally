import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminSettlementsView } from '@/features/admin/components/AdminSettlementsView';

export const metadata = {
  title: 'Organizer Settlements | Rally',
};

/**
 * Organizer settlement ledger route shell.
 *
 * @returns {React.ReactElement} Settlements page
 */
export default function AdminSettlementsPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading settlements..." />}>
      <AdminSettlementsView />
    </Suspense>
  );
}
