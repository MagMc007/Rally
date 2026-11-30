import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminDashboardView } from '@/features/admin/components/AdminDashboardView';

export const metadata = {
  title: 'Admin Overview | Rally',
};

/**
 * Platform overview route shell.
 *
 * @returns {React.ReactElement} Admin dashboard page
 */
export default function AdminDashboardPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading platform overview..." />}>
      <AdminDashboardView />
    </Suspense>
  );
}
