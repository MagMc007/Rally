'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useGetEventQuery } from '@/features/events/api/eventsApi';
import { EventForm } from '@/features/events/components/EventForm';
import { LoadingState } from '@/components/shared/LoadingState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ROUTES } from '@/lib/constants/routes';
import type { EventDetail } from '@/features/events/types/event.types';

/**
 * Event modification page allowing organizers to edit metadata, dates,
 * venue details, and admission policies.
 *
 * @returns {React.ReactElement} Event modification view
 */
export default function EditEventPage(): React.ReactElement {
  const router = useRouter();
  const params = useParams();
  const eventId = params.eventId as string;

  const {
    data: event,
    isLoading,
    isError,
    refetch,
  } = useGetEventQuery(eventId, { skip: !eventId });

  const handleSuccess = (updated: EventDetail) => {
    router.push(ROUTES.ORGANIZER.EVENT_OVERVIEW(updated.id));
  };

  const handleCancel = () => {
    router.push(ROUTES.ORGANIZER.EVENT_OVERVIEW(eventId));
  };

  if (isLoading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading event details..." />
      </div>
    );
  }

  if (isError || !event) {
    return (
      <ErrorState
        title="Event Not Found"
        error="Could not find the event you are trying to edit, or you do not have permission to modify it."
        onRetry={() => {
          refetch();
        }}
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[var(--line)]">
        <div>
          <Link
            href={ROUTES.ORGANIZER.EVENT_OVERVIEW(eventId)}
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] mb-2 transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Back to Event Overview</span>
          </Link>

          <h1 className="text-3xl sm:text-4xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
            Edit Event
          </h1>
          <p className="text-xs font-mono text-[var(--muted)] mt-1">
            Updating: <span className="text-[var(--fg)] font-semibold">{event.title}</span>
          </p>
        </div>
      </div>

      {/* Form Card */}
      <EventForm
        mode="edit"
        initialData={event}
        onSuccess={handleSuccess}
        onCancel={handleCancel}
      />
    </div>
  );
}
