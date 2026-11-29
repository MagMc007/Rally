'use client';

import React, { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { SearchInput } from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import { buildQueryParams } from '@/lib/utils/url';
import { useListAdminSettlementsQuery } from '../api/adminApi';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { SettlementsTable } from './SettlementsTable';
import {
  parseSettlementFilters,
  serializeSettlementFilters,
  withFilterChange,
} from '../utils/adminFilters';
import type { SettlementFilters } from '../types/admin.types';

/**
 * Organizer settlement ledger with URL-backed search and period filters.
 *
 * @returns {React.ReactElement} Settlements view
 */
export function AdminSettlementsView(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = useMemo(
    () => parseSettlementFilters(searchParams.toString()),
    [searchParams]
  );
  const { data, isLoading, error, refetch } = useListAdminSettlementsQuery(filters);

  const updateFilters = (changes: Partial<SettlementFilters>) => {
    const next = withFilterChange(filters, changes);
    const query = buildQueryParams(serializeSettlementFilters(next));
    router.replace(`${ROUTES.ADMIN.SETTLEMENTS}${query}`, { scroll: false });
  };

  return (
    <AdminPageShell
      title="Organizer Settlements"
      kicker="Payout Eligibility"
      description="Backend-computed totals for organizers with completed events."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="space-y-2">
          <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
            Search organizer
          </span>
          <SearchInput
            value={filters.search ?? ''}
            onChange={(value) => updateFilters({ search: value.trim() || undefined })}
            placeholder="Name, username or business..."
            aria-label="Search organizers"
          />
        </div>
        <div className="space-y-2">
          <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
            From
          </span>
          <Input
            type="date"
            value={filters.from?.slice(0, 10) ?? ''}
            onChange={(event) =>
              updateFilters({
                from: event.target.value ? `${event.target.value}T00:00:00.000Z` : undefined,
              })
            }
            aria-label="Filter from date"
          />
        </div>
        <div className="space-y-2">
          <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
            To
          </span>
          <Input
            type="date"
            value={filters.to?.slice(0, 10) ?? ''}
            onChange={(event) =>
              updateFilters({
                to: event.target.value ? `${event.target.value}T23:59:59.999Z` : undefined,
              })
            }
            aria-label="Filter to date"
          />
        </div>
      </div>

      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data?.items.length)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="No organizers found"
        emptyDescription="Organizers with completed events will appear here."
      >
        <SettlementsTable
          settlements={data?.items ?? []}
          meta={data?.meta}
          onPageChange={(page) => updateFilters({ page })}
          onView={(organizerId) => router.push(ROUTES.ADMIN.SETTLEMENT_DETAIL(organizerId))}
        />
      </AdminStateBoundary>
    </AdminPageShell>
  );
}
