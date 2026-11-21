'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingState,
  Pagination,
} from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import type { ApiError, PaginationMeta } from '@/types/api';
import { useListOrdersQuery } from '../api/ordersApi';
import { useOrderFilters, type OrderStatusFilter } from '../hooks/useOrderFilters';
import { OrderCard } from './OrderCard';

const STATUS_TABS: Array<{ label: string; value: OrderStatusFilter }> = [
  { label: 'All orders', value: 'ALL' },
  { label: 'Awaiting payment', value: 'PENDING' },
  { label: 'Paid', value: 'PAID' },
  { label: 'Expired', value: 'CANCELLED' },
];

/**
 * Attendee order history with URL-driven status filtering and pagination.
 *
 * @returns {React.ReactElement} Order history view
 */
export function OrdersHistoryView(): React.ReactElement {
  const router = useRouter();
  const { filters, activeStatus, setStatus, setPage } = useOrderFilters();
  const { data, isLoading, isFetching, error, refetch } = useListOrdersQuery(filters, {
    refetchOnFocus: true,
  });

  const apiError = error as ApiError | undefined;

  if (apiError?.status === 403) {
    return (
      <ForbiddenState
        variant="inline"
        title="Orders are private"
        message="Only the account that placed an order can view its history."
      />
    );
  }

  if (apiError?.status === 404) {
    notFound();
  }

  const orders = data?.items ?? [];
  const paginationMeta: PaginationMeta | undefined = data
    ? {
        ...data.meta,
        hasNext: Boolean(data.meta.hasNext),
        hasPrev: Boolean(data.meta.hasPrev),
      }
    : undefined;

  return (
    <div className="attendee-page-body">
      <div className="attendee-wrap">
        <header className="attendee-header-block">
          <div className="attendee-kicker">
            <span className="attendee-kicker-bar" />
            <span className="attendee-kicker-text">Purchase history</span>
          </div>
          <h1 className="attendee-hero-title">Your orders.</h1>
        </header>

        <div className="mb-7 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {STATUS_TABS.map((tab) => {
            const isActive = activeStatus === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatus(tab.value)}
                aria-pressed={isActive}
                className={`shrink-0 rounded-full border px-4 py-2 font-mono text-[0.72rem] font-bold uppercase tracking-wider transition-colors ${
                  isActive
                    ? 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <LoadingState variant="card" message="Loading your orders..." />
        ) : error && !data ? (
          <ErrorState
            title="Could not load your orders"
            error={apiError}
            onRetry={() => {
              void refetch();
            }}
            isRetrying={isFetching}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders yet"
            description="Once you book tickets, your orders and receipts will appear here."
            actionLabel="Browse events"
            onAction={() => {
              router.push(ROUTES.EXPLORE);
            }}
          />
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
            {paginationMeta && <Pagination meta={paginationMeta} onPageChange={setPage} />}
          </div>
        )}
      </div>
    </div>
  );
}
