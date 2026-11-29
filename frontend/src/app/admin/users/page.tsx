import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminUsersView } from '@/features/admin/components/AdminUsersView';

export const metadata = {
  title: 'User Management | Rally',
};

/**
 * Administrative user directory route shell.
 *
 * @returns {React.ReactElement} User management page
 */
export default function AdminUsersPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading user directory..." />}>
      <AdminUsersView />
    </Suspense>
  );
}
