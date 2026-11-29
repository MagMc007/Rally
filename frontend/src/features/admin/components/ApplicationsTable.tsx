import React from 'react';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, StatusBadge, type Column } from '@/components/shared';
import { formatDate } from '@/lib/utils/date';
import type { PaginationMeta } from '@/types/api';
import type { OrganizerApplication } from '@/features/organizer';

/**
 * Props accepted by the organizer applications table.
 */
export interface ApplicationsTableProps {
  applications: OrganizerApplication[];
  meta?: PaginationMeta;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onView: (applicationId: string) => void;
}

/**
 * Renders a paginated verification queue with applicant and business summaries.
 *
 * @param {ApplicationsTableProps} props Application rows and navigation handler
 * @returns {React.ReactElement} Applications table
 */
export function ApplicationsTable({
  applications,
  meta,
  isLoading = false,
  onPageChange,
  onView,
}: ApplicationsTableProps): React.ReactElement {
  const columns: Column<OrganizerApplication>[] = [
    {
      header: 'Applicant',
      cell: (application) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-bold text-sm text-[var(--fg)]">
            {application.user?.name ?? application.applicantEmail}
          </span>
          {application.user?.username && (
            <span className="font-mono text-[0.7rem] text-[var(--muted)]">
              @{application.user.username}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Business',
      cell: (application) => (
        <span className="text-sm text-[var(--fg)]">{application.businessName}</span>
      ),
    },
    {
      header: 'Status',
      cell: (application) => <StatusBadge status={application.status} type="verification" />,
    },
    {
      header: 'Submitted',
      cell: (application) => (
        <span className="font-mono text-xs text-[var(--muted)]">
          {formatDate(application.submittedAt, 'MMM d, yyyy')}
        </span>
      ),
    },
    {
      header: 'Actions',
      cell: (application) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-mono text-[0.65rem] uppercase tracking-wider"
          onClick={() => onView(application.id)}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <DataTable
        columns={columns}
        data={applications}
        isLoading={isLoading}
        emptyTitle="No applications found"
        emptyDescription="Applications with the selected status will appear here."
      />
      {meta && onPageChange && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
