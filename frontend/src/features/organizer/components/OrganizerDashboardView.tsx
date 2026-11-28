'use client';

import React, { useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { ForbiddenState } from '@/components/shared/ForbiddenState';
import { LoadingState } from '@/components/shared/LoadingState';
import { useListEventsQuery } from '@/features/events/api/eventsApi';
import { isApiError } from '@/lib/api/errors';
import { ROUTES } from '@/lib/constants/routes';
import { useGetOrganizerDashboardQuery } from '../api/organizerApi';
import { DashboardStats } from './DashboardStats';
import { UpcomingEventsList } from './UpcomingEventsList';

/** Client-only timestamp used as the lower bound of the upcoming-events query. */
let clientRequestTime: string | null = null;

/**
 * Returns a stable client timestamp after mount.
 *
 * @returns {string | null} Cached ISO instant, or null during server rendering
 */
function getClientRequestTime(): string | null {
  if (clientRequestTime === null) {
    clientRequestTime = new Date().toISOString();
  }
  return clientRequestTime;
}

/**
 * Provides the deterministic server snapshot so prerendering never reads a clock.
 *
 * @returns {string | null} Always null
 */
function getServerRequestTime(): string | null {
  return null;
}

/**
 * Empty subscription for the static request-time snapshot.
 *
 * @returns {() => void} No-op unsubscribe handler
 */
function subscribeToRequestTime(): () => void {
  return () => {};
}

/**
 * Composes the organizer dashboard from backend aggregates and the organizer's
 * upcoming published events. All filters and metric values come from the API.
 *
 * @returns {React.ReactElement} Organizer dashboard view
 */
export function OrganizerDashboardView(): React.ReactElement {
  const router = useRouter();
  const startDate = useSyncExternalStore(
    subscribeToRequestTime,
    getClientRequestTime,
    getServerRequestTime
  );

  const {
    data: dashboard,
    isLoading: isDashboardLoading,
    isError: isDashboardError,
    error: dashboardError,
    refetch: refetchDashboard,
  } = useGetOrganizerDashboardQuery();

  const {
    data: eventPage,
    isLoading: areEventsLoading,
    isError: areEventsError,
    error: eventsError,
    refetch: refetchEvents,
  } = useListEventsQuery(
    startDate ? { mine: true, status: 'PUBLISHED', startDate, limit: 5 } : undefined,
    { skip: !startDate }
  );

  const header = (
    <PageHeader
      title="Dashboard"
      kicker="Organizer Portal"
      description="Overview of ticket sales, revenue, and upcoming events."
      variant="organizer"
    />
  );

  if (isDashboardError) {
    return (
      <div>
        {header}
        {isApiError(dashboardError) && dashboardError.status === 403 ? (
          <ForbiddenState
            variant="inline"
            title="Dashboard unavailable"
            message="Your account does not have organizer access to these reports."
          />
        ) : (
          <ErrorState
            title="Could not load the dashboard"
            error={dashboardError}
            onRetry={() => {
              refetchDashboard();
            }}
          />
        )}
      </div>
    );
  }

  if (isDashboardLoading || !dashboard) {
    return (
      <div>
        {header}
        <LoadingState variant="card" message="Loading dashboard metrics..." />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {header}
      <DashboardStats data={dashboard} />
      <UpcomingEventsList
        events={eventPage?.items ?? []}
        isLoading={areEventsLoading}
        error={areEventsError ? eventsError : null}
        onRetry={() => {
          refetchEvents();
        }}
        onBrowseEvents={() => {
          router.push(ROUTES.ORGANIZER.EVENTS);
        }}
      />
    </div>
  );
}
