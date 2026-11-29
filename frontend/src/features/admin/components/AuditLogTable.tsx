import React from 'react';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, type Column } from '@/components/shared';
import { RoleBadge } from '@/features/users';
import { formatDate } from '@/lib/utils/date';
import type { PaginationMeta } from '@/types/api';
import type { AuditLogEntry } from '../types/admin.types';

/**
 * Props accepted by the audit trail table.
 */
export interface AuditLogTableProps {
  logs: AuditLogEntry[];
  meta?: PaginationMeta;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onOpen: (log: AuditLogEntry) => void;
}

/**
 * Summarizes immutable audit entries. Metadata is shown as plain text and the
 * full record is exposed through the detail drawer.
 *
 * @param {AuditLogTableProps} props Audit rows and detail handler
 * @returns {React.ReactElement} Audit trail table
 */
export function AuditLogTable({
  logs,
  meta,
  isLoading = false,
  onPageChange,
  onOpen,
}: AuditLogTableProps): React.ReactElement {
  const columns: Column<AuditLogEntry>[] = [
    {
      header: 'Timestamp',
      cell: (log) => (
        <span className="font-mono text-[0.7rem] text-[var(--muted)] whitespace-nowrap">
          {formatDate(log.createdAt, 'MMM d, yyyy HH:mm')}
        </span>
      ),
    },
    {
      header: 'Action',
      cell: (log) => <span className="font-mono font-bold text-xs text-amber-400">{log.action}</span>,
    },
    {
      header: 'Actor',
      cell: (log) => (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-[var(--fg)]">{log.user?.name ?? 'System'}</span>
          {log.user && <RoleBadge role={log.user.role} size="sm" />}
        </div>
      ),
    },
    {
      header: 'Entity',
      cell: (log) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-[0.7rem] uppercase text-[var(--fg)]">{log.entityType}</span>
          <span className="font-mono text-[0.65rem] text-[var(--muted)] truncate max-w-[12rem]">
            {log.entityId}
          </span>
        </div>
      ),
    },
    {
      header: 'Details',
      cell: (log) => (
        <span className="max-w-[20rem] truncate text-[0.7rem] font-mono text-[var(--muted)]">
          {log.metadata ? JSON.stringify(log.metadata) : 'No metadata'}
        </span>
      ),
    },
    {
      header: 'Actions',
      cell: (log) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-mono text-[0.65rem] uppercase"
          onClick={() => onOpen(log)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <DataTable
        columns={columns}
        data={logs}
        isLoading={isLoading}
        emptyTitle="No audit entries found"
        emptyDescription="Entries matching the selected filters will appear here."
      />
      {meta && onPageChange && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
