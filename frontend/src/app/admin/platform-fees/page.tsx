import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminPlatformFeesView } from '@/features/admin/components/AdminPlatformFeesView';

export const metadata = {
  title: 'Platform Fees | Rally',
};

/**
 * Platform commission configuration route shell.
 *
 * @returns {React.ReactElement} Platform fees page
 */
export default function AdminPlatformFeesPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading platform fees..." />}>
      <AdminPlatformFeesView />
    </Suspense>
  );
}
