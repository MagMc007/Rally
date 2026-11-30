import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminOrganizersView } from '@/features/admin/components/AdminOrganizersView';

export const metadata = {
  title: 'Organizer Applications | Rally',
};

/**
 * Organizer verification queue route shell.
 *
 * @returns {React.ReactElement} Organizer applications page
 */
export default function AdminOrganizersPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading verification queue..." />}>
      <AdminOrganizersView />
    </Suspense>
  );
}
