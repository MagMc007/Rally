'use client';

import React, { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { buildQueryParams } from '@/lib/utils/url';
import {
  useLazyGetAuditLogDetailQuery,
  useListAuditLogsQuery,
} from '../api/adminApi';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { AuditFilterBar } from './AuditFilters';
import { AuditLogDetailDrawer } from './AuditLogDetailDrawer';
import { AuditLogTable } from './AuditLogTable';
import {
  parseAuditFilters,
  serializeAuditFilters,
  withFilterChange,
} from '../utils/adminFilters';
import type { AuditFilters as AuditFilterValues, AuditLogEntry } from '../types/admin.types';
import { ROUTES } from '@/lib/constants/routes';

/**
 * Immutable audit trail with URL-backed filters and a detail drawer that
 * renders metadata as formatted text.
 *
 * @returns {React.ReactElement} Audit logs view
 */
export function AdminAuditLogsView(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = useMemo(
    () => parseAuditFilters(searchParams.toString()),
    [searchParams]
  );
  const { data, isLoading, error, refetch } = useListAuditLogsQuery(filters);
  const [fetchDetail, { data: detailData }] = useLazyGetAuditLogDetailQuery();
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const updateFilters = (changes: Partial<AuditFilterValues>) => {
    const next = withFilterChange(filters, changes);
    const query = buildQueryParams(serializeAuditFilters(next));
    router.replace(`${ROUTES.ADMIN.AUDIT_LOGS}${query}`, { scroll: false });
  };

  const openDetail = (log: AuditLogEntry) => {
    setSelectedLog(log);
    void fetchDetail(log.id);
  };

  const drawerLog =
    detailData && selectedLog && detailData.id === selectedLog.id ? detailData : selectedLog;

  return (
    <AdminPageShell
      title="Audit Logs"
      kicker="Immutable Audit Trail & Compliance"
      description="Search recorded platform actions and inspect their before/after metadata."
    >
      <AuditFilterBar filters={filters} onChange={updateFilters} />

      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data?.items.length)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="No audit entries found"
        emptyDescription="Try a different action, entity or date range."
      >
        <AuditLogTable
          logs={data?.items ?? []}
          meta={data?.meta}
          onPageChange={(page) => updateFilters({ page })}
          onOpen={openDetail}
        />
      </AdminStateBoundary>

      <AuditLogDetailDrawer
        log={drawerLog}
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
      />
    </AdminPageShell>
  );
}
