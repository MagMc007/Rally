'use client';

import React from 'react';
import Link from 'next/link';
import { Activity, Calendar, DollarSign, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/date';
import { ROUTES } from '@/lib/constants/routes';
import { useGetAdminDashboardQuery, useListAuditLogsQuery } from '../api/adminApi';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { AdminStats } from './AdminStats';

/**
 * Platform overview with backend-provided metrics and links into the action
 * queues. Refund-derived counters are never requested or rendered.
 *
 * @returns {React.ReactElement} Admin dashboard view
 */
export function AdminDashboardView(): React.ReactElement {
  const { data, isLoading, error, refetch } = useGetAdminDashboardQuery();
  const {
    data: auditData,
    isLoading: isAuditLoading,
    error: auditError,
    refetch: refetchAudit,
  } = useListAuditLogsQuery({ page: 1, limit: 4 });

  const stats = [
    {
      id: 'gmv',
      label: 'Gross merchandise value',
      value: data?.financials.grossMerchandiseValue ?? '0.00',
      money: true,
      icon: DollarSign,
      accent: true,
    },
    {
      id: 'fees',
      label: 'Platform fees collected',
      value: data?.financials.platformFeesCollected ?? '0.00',
      money: true,
      icon: Activity,
    },
    {
      id: 'users',
      label: 'Registered users',
      value: data?.users.total ?? 0,
      icon: Users,
    },
    {
      id: 'events',
      label: 'Published events',
      value: data?.events.byStatus.PUBLISHED ?? 0,
      icon: Calendar,
    },
  ];

  return (
    <AdminPageShell
      title="Platform Overview"
      kicker="Executive Console"
      description="Monitor platform scale, financial totals and the queues that need attention."
    >
      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="Overview unavailable"
        emptyDescription="Platform metrics could not be loaded."
      >
        {data ? (
          <>
            <AdminStats items={stats} isLoading={isLoading} />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <Card className="lg:col-span-6 p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
                      Verification queue
                    </h3>
                  </div>
                  <Link
                    href={ROUTES.ADMIN.APPLICATIONS}
                    className="font-mono text-xs uppercase tracking-wider text-[var(--muted)] underline underline-offset-4 hover:text-[var(--fg)]"
                  >
                    Manage →
                  </Link>
                </div>
                <Link
                  href={ROUTES.ADMIN.APPLICATIONS}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 hover:border-[var(--fg)] transition-colors"
                >
                  <div>
                    <p className="font-bold text-sm text-[var(--fg)]">Organizer applications</p>
                    <p className="font-mono text-[0.7rem] text-[var(--muted)]">Awaiting review</p>
                  </div>
                  <span className="text-2xl font-bold font-display tabular-nums text-amber-400">
                    {data.actionablePending.pendingOrganizerApplications}
                  </span>
                </Link>
              </Card>

              <Card className="lg:col-span-6 p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-rose-400" aria-hidden="true" />
                    <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
                      Moderation queue
                    </h3>
                  </div>
                  <Link
                    href={ROUTES.ADMIN.MODERATION}
                    className="font-mono text-xs uppercase tracking-wider text-[var(--muted)] underline underline-offset-4 hover:text-[var(--fg)]"
                  >
                    Review →
                  </Link>
                </div>
                <Link
                  href={ROUTES.ADMIN.MODERATION}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 hover:border-[var(--fg)] transition-colors"
                >
                  <div>
                    <p className="font-bold text-sm text-[var(--fg)]">Flagged events</p>
                    <p className="font-mono text-[0.7rem] text-[var(--muted)]">Awaiting decision</p>
                  </div>
                  <span className="text-2xl font-bold font-display tabular-nums text-rose-400">
                    {data.actionablePending.flaggedEvents}
                  </span>
                </Link>
              </Card>
            </div>
          </>
        ) : null}
      </AdminStateBoundary>

      <Card className="p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h3 className="text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
              Recent audit activity
            </h3>
          </div>
          <Link
            href={ROUTES.ADMIN.AUDIT_LOGS}
            className="font-mono text-xs uppercase tracking-wider text-[var(--muted)] underline underline-offset-4 hover:text-[var(--fg)]"
          >
            Full log →
          </Link>
        </div>

        <AdminStateBoundary
          isLoading={isAuditLoading}
          hasData={Boolean(auditData?.items.length)}
          error={auditError}
          onRetry={() => {
            void refetchAudit();
          }}
          emptyTitle="No audit activity"
          emptyDescription="Recorded platform actions will appear here."
        >
          <ul className="space-y-3">
            {auditData?.items.map((log) => (
              <li
                key={log.id}
                className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 font-mono text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-3 text-[var(--muted)]">
                  <span className="font-bold uppercase text-[var(--fg)]">{log.action}</span>
                  <span>{formatDate(log.createdAt, 'MMM d, yyyy HH:mm')}</span>
                </div>
                <p className="text-[var(--muted)] truncate">
                  {log.user?.name ?? 'System'} · {log.entityType}
                </p>
              </li>
            ))}
          </ul>
        </AdminStateBoundary>
      </Card>
    </AdminPageShell>
  );
}
