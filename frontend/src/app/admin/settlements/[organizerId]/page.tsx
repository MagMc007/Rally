import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminSettlementDetailView } from '@/features/admin/components/AdminSettlementDetailView';

export const metadata = {
  title: 'Settlement Breakdown | Rally',
};

/**
 * Organizer settlement breakdown route shell.
 *
 * @returns {React.ReactElement} Settlement detail page
 */
export default function AdminSettlementDetailPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading settlement breakdown..." />}>
      <AdminSettlementDetailView />
    </Suspense>
  );
}
