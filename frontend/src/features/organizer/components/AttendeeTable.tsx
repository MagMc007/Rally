import React from 'react';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatDateTime } from '@/lib/utils/date';
import type { ReportAttendee } from '../types/report.types';

export interface AttendeeTableProps {
  rows: ReportAttendee[];
  isLoading: boolean;
}

/**
 * Renders the event attendee roster with defensive status presentation.
 * Email is shown only when the backend supplied one for the row.
 *
 * @param {AttendeeTableProps} props Attendee rows and loading state
 * @returns {React.ReactElement} Attendee roster table
 */
export function AttendeeTable({ rows, isLoading }: AttendeeTableProps): React.ReactElement {
  const columns: Column<ReportAttendee>[] = [
    {
      header: 'Attendee',
      cell: (row) => (
        <div className="space-y-0.5">
          <span className="font-bold text-sm text-[var(--fg)]">
            {row.attendee?.name ?? 'Unknown attendee'}
          </span>
          {row.attendee?.email ? (
            <span className="block text-xs font-mono text-[var(--muted)]">
              {row.attendee.email}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Tier',
      cell: (row) => (
        <span className="text-xs font-mono text-[var(--muted)]">
          {row.ticketTier?.name ?? '—'}
        </span>
      ),
    },
    {
      header: 'Ticket Code',
      cell: (row) => (
        <span className="font-mono text-xs font-bold text-[var(--fg)]">{row.ticketCode}</span>
      ),
    },
    {
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} type="ticket" size="sm" />,
    },
    {
      header: 'Check-in',
      cell: (row) =>
        row.checkedIn ? (
          <div className="space-y-0.5">
            <span className="text-xs font-mono text-emerald-400">Checked in</span>
            {row.checkedInAt ? (
              <span className="block text-[11px] font-mono text-[var(--muted)]">
                {formatDateTime(row.checkedInAt)}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-xs font-mono text-[var(--muted)]">Not checked in</span>
        ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={rows}
      isLoading={isLoading}
      keyExtractor={(row) => row.ticketId}
      emptyTitle="No attendees found"
      emptyDescription="No issued tickets match the current search or status filter."
    />
  );
}
