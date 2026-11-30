import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared/LoadingState';
import { AdminAuditLogsView } from '@/features/admin/components/AdminAuditLogsView';

export const metadata = {
  title: 'Audit Logs | Rally',
};

/**
 * Immutable audit trail route shell.
 *
 * @returns {React.ReactElement} Audit logs page
 */
export default function AdminAuditLogsPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Loading audit trail..." />}>
      <AdminAuditLogsView />
    </Suspense>
  );
}
