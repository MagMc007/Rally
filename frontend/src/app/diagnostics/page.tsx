'use client';

import React, { useSyncExternalStore } from 'react';
import { Activity, Database, Server, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useGetHealthQuery } from '@/lib/api/healthApi';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/date';

const emptySubscribe = () => () => {};

export default function DiagnosticsPage() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const { data, error, isLoading, isFetching, refetch } = useGetHealthQuery(undefined, {
    skip: !isClient,
  });

  const isHealthy = data?.status === 'ok' || data?.status === 'healthy';
  const dbStatus =
    typeof data?.database === 'string'
      ? data.database
      : data?.database?.status || (isHealthy ? 'connected' : 'unknown');

  return (
    <main className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-[var(--bg)] text-[var(--fg)]">
      <div className="wrap max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <div className="eyebrow">
            <span>SYSTEM & PLATFORM INTEGRITY</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
            SYSTEM DIAGNOSTICS.
          </h1>
          <p className="text-sm text-[var(--muted)] max-w-xl">
            Live operational status, backend API connectivity, database ping, and environment diagnostics.
          </p>
        </div>

        {/* Action Bar */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--line)]">
          <div className="flex items-center gap-2">
            <StatusBadge
              status={isHealthy ? 'PUBLISHED' : error ? 'CANCELLED' : 'DRAFT'}
              className="text-xs"
            />
            <span className="text-xs font-mono text-[var(--muted)]">
              {isFetching ? 'Checking system status...' : 'Diagnostic cycle complete'}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            isLoading={isFetching}
          >
            <RefreshCw className="h-3.5 w-3.5 mr-2" />
            Re-run Check
          </Button>
        </div>

        {/* Content States */}
        {isLoading ? (
          <LoadingState variant="card" message="Pinging backend services..." />
        ) : error ? (
          <ErrorState
            error={error}
            title="Failed to connect to backend API"
            onRetry={() => refetch()}
            isRetrying={isFetching}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* API Status Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-mono tracking-wider">REST API Gateway</CardTitle>
                <Server className="h-4 w-4 text-[var(--muted)]" />
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--muted)] font-mono uppercase">API Status</span>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="text-xs font-mono font-bold uppercase text-emerald-400">
                      {data?.status || 'OK'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--muted)]">Last Ping</span>
                  <span className="text-[var(--fg)]">
                    {formatDate(data?.timestamp, 'MMM d, yyyy • HH:mm:ss')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--muted)]">Base URL</span>
                  <span className="text-[var(--fg)] truncate max-w-[180px]">
                    {process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Database Status Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-mono tracking-wider">Database Connection</CardTitle>
                <Database className="h-4 w-4 text-[var(--muted)]" />
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--muted)] font-mono uppercase">Database Link</span>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-mono font-bold uppercase text-emerald-400">
                      {dbStatus}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--muted)]">Engine</span>
                  <span className="text-[var(--fg)]">PostgreSQL (Prisma ORM)</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--muted)]">Diagnostic Probe</span>
                  <span className="text-[var(--fg)]">SELECT 1 as alive</span>
                </div>
              </CardContent>
            </Card>

            {/* Environment Summary */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-sm font-mono tracking-wider flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[var(--muted)]" />
                  Frontend Architecture Verification
                </CardTitle>
                <CardDescription>
                  Foundational state management, credentials, and API client configuration.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
                  <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] space-y-1">
                    <span className="text-[var(--muted)] block">Credentials Mode</span>
                    <span className="font-bold text-[var(--fg)]">include (HTTP-only)</span>
                  </div>
                  <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] space-y-1">
                    <span className="text-[var(--muted)] block">Cache & Query Layer</span>
                    <span className="font-bold text-[var(--fg)]">RTK Query (baseApi)</span>
                  </div>
                  <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] space-y-1">
                    <span className="text-[var(--muted)] block">Event Timezone</span>
                    <span className="font-bold text-[var(--fg)]">
                      {process.env.NEXT_PUBLIC_EVENT_TIMEZONE || 'Africa/Addis_Ababa'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}

