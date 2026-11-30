'use client';

import React, { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { SearchInput } from '@/components/shared';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ROUTES } from '@/lib/constants/routes';
import { buildQueryParams } from '@/lib/utils/url';
import type { PaymentStatus } from '@/types/common';
import { useAdminListUsersQuery } from '@/features/users';
import {
  useListAdminTransactionsQuery,
} from '../api/adminApi';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { TransactionsTable } from './TransactionsTable';
import {
  parseTransactionFilters,
  serializeTransactionFilters,
  withFilterChange,
} from '../utils/adminFilters';
import type { TransactionFilters } from '../types/admin.types';

const STATUS_OPTIONS: Array<PaymentStatus | 'ALL'> = ['ALL', 'PENDING', 'SUCCESS', 'FAILED'];

/**
 * Transaction ledger with URL-backed filters. The organizer picker reuses the
 * administrative user directory restricted to the ORGANIZER role.
 *
 * @returns {React.ReactElement} Platform transactions view
 */
export function AdminTransactionsView(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = useMemo(
    () => parseTransactionFilters(searchParams.toString()),
    [searchParams]
  );
  const { data, isLoading, error, refetch } = useListAdminTransactionsQuery(filters);
  const { data: organizers } = useAdminListUsersQuery({ role: 'ORGANIZER', limit: 100 });

  const updateFilters = (changes: Partial<TransactionFilters>) => {
    const next = withFilterChange(filters, changes);
    const query = buildQueryParams(serializeTransactionFilters(next));
    router.replace(`${ROUTES.ADMIN.TRANSACTIONS}${query}`, { scroll: false });
  };

  return (
    <AdminPageShell
      title="Platform Transactions"
      kicker="Financial Ledger & Chapa Gateways"
      description="Inspect payment references, amounts and recorded fee splits across the platform."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="space-y-2">
          <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
            Search
          </span>
          <SearchInput
            value={filters.search ?? ''}
            onChange={(value) => updateFilters({ search: value.trim() || undefined })}
            placeholder="Reference or customer..."
            aria-label="Search transactions"
          />
        </div>
        <div className="space-y-2">
          <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
            Status
          </span>
          <Select
            value={filters.status ?? 'ALL'}
            onValueChange={(value) =>
              updateFilters({ status: value === 'ALL' ? undefined : (value as PaymentStatus) })
            }
          >
            <SelectTrigger aria-label="Filter by status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((status) => (
                <SelectItem key={status} value={status}>
                  {status === 'ALL' ? 'All statuses' : status.toLowerCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
            Organizer
          </span>
          <Select
            value={filters.organizerId ?? 'ALL'}
            onValueChange={(value) =>
              updateFilters({ organizerId: value === 'ALL' ? undefined : value })
            }
          >
            <SelectTrigger aria-label="Filter by organizer">
              <SelectValue placeholder="All organizers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All organizers</SelectItem>
              {(organizers?.items ?? []).map((organizer) => (
                <SelectItem key={organizer.id} value={organizer.id}>
                  {organizer.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
        emptyTitle="No transactions found"
        emptyDescription="Try adjusting the status, organizer or date filters."
      >
        <TransactionsTable
          transactions={data?.items ?? []}
          meta={data?.meta}
          onPageChange={(page) => updateFilters({ page })}
          onOpen={(transactionId) => router.push(ROUTES.ADMIN.TRANSACTION_DETAIL(transactionId))}
        />
      </AdminStateBoundary>
    </AdminPageShell>
  );
}
