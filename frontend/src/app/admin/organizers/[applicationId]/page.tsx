import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminApplicationDetailView } from '@/features/admin/components/AdminApplicationDetailView';

export const metadata = {
  title: 'Application Review | Rally',
};

/**
 * Single organizer application review route shell.
 *
 * @returns {React.ReactElement} Application review page
 */
export default function AdminApplicationDetailPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading application..." />}>
      <AdminApplicationDetailView />
    </Suspense>
  );
}
