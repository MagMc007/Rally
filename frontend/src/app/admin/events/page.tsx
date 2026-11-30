import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminModerationView } from '@/features/admin/components/AdminModerationView';

export const metadata = {
  title: 'Event Moderation | Rally',
};

/**
 * Administrative event moderation route shell.
 *
 * @returns {React.ReactElement} Event moderation page
 */
export default function AdminEventsPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading moderation queue..." />}>
      <AdminModerationView />
    </Suspense>
  );
}
