'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useGetEventQuery } from '@/features/events/api/eventsApi';
import { CheckInView } from '@/features/tickets/components/CheckInView';
import { ErrorState, ForbiddenState, LoadingState } from '@/components/shared';
import { ROUTES } from '@/lib/constants/routes';
import type { ApiError } from '@/types/api';

const QrScanner = dynamic(
  () => import('@/features/tickets/components/QrScanner').then((module) => module.QrScanner),
  {
    ssr: false,
    loading: () => <LoadingState variant="card" message="Preparing the scanner..." />,
  }
);

/**
 * Ownership-guarded entry point for the per-event door scanner.
 * The camera component is deferred to the browser because it owns a media stream.
 *
 * @returns {React.ReactElement} Event guard and the check-in workspace
 */
export default function OrganizerEventCheckInPage(): React.ReactElement {
  const params = useParams();
  const eventId = params.eventId as string;

  const {
    data: event,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetEventQuery(eventId, { skip: !eventId });

  if (isLoading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading event..." />
      </div>
    );
  }

  const apiError = error as ApiError | undefined;
  if (isError || !event) {
    if (apiError?.status === 403) {
      return (
        <ForbiddenState
          variant="inline"
          title="Not your event"
          message="You do not have permission to check in tickets for this event."
          onReturnHome={() => {
            window.location.assign(ROUTES.ORGANIZER.EVENTS);
          }}
        />
      );
    }

    return (
      <ErrorState
        title="Event unavailable"
        error="Could not load this event for check-in."
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <CheckInView
      eventId={event.id}
      eventTitle={event.title}
      renderScanner={({ onDecode, paused }) => (
        <QrScanner onDecode={onDecode} paused={paused} />
      )}
    />
  );
}
