'use client';

import React, { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ROUTES } from '@/lib/constants/routes';
import { buildQueryParams } from '@/lib/utils/url';
import type { OrganizerVerificationStatus } from '@/types/common';
import { useListApplicationsQuery } from '@/features/organizer';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { ApplicationsTable } from './ApplicationsTable';
import {
  parseApplicationFilters,
  serializeApplicationFilters,
  withFilterChange,
} from '../utils/adminFilters';
import type { AdminApplicationFilters } from '../types/admin.types';

const STATUS_TABS: Array<{ label: string; value: OrganizerVerificationStatus }> = [
  { label: 'Under review', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
];

/**
 * Organizer verification queue with status tabs that default to pending
 * applications. Filters and pagination remain in the URL.
 *
 * @returns {React.ReactElement} Organizer applications list view
 */
export function AdminOrganizersView(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = useMemo(
    () => parseApplicationFilters(searchParams.toString()),
    [searchParams]
  );
  const activeStatus = filters.status ?? 'PENDING';
  const { data, isLoading, error, refetch } = useListApplicationsQuery({
    ...filters,
    status: activeStatus,
  });

  const updateFilters = (changes: Partial<AdminApplicationFilters>) => {
    const next = withFilterChange(filters, changes);
    const query = buildQueryParams(serializeApplicationFilters(next));
    router.replace(`${ROUTES.ADMIN.ORGANIZERS}${query}`, { scroll: false });
  };

  return (
    <AdminPageShell
      title="Organizer Applications"
      kicker="Compliance & Verification Queue"
      description="Review business details before granting event creation and payout access."
    >
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none" role="tablist">
        {STATUS_TABS.map((tab) => {
          const isActive = activeStatus === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => updateFilters({ status: tab.value })}
              className={`px-4 py-2 rounded-full font-mono text-xs uppercase font-bold tracking-wider transition-all shrink-0 ${
                isActive
                  ? 'bg-[var(--fg)] text-[var(--bg)] shadow-md'
                  : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)] hover:text-[var(--fg)] hover:border-[var(--fg)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data?.items.length)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="No applications in this queue"
        emptyDescription="Applications with the selected status will appear here."
      >
        <ApplicationsTable
          applications={data?.items ?? []}
          meta={data?.meta}
          onPageChange={(page) => updateFilters({ page })}
          onView={(applicationId) => router.push(ROUTES.ADMIN.APPLICATION_DETAIL(applicationId))}
        />
      </AdminStateBoundary>
    </AdminPageShell>
  );
}
