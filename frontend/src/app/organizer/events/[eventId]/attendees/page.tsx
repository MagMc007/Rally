'use client';

import React, { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { LoadingState } from '@/components/shared/LoadingState';
import { EventAttendeesView } from '@/features/organizer/components/EventAttendeesView';

/**
 * Inner route component reading the event id from the path.
 *
 * @returns {React.ReactElement} Event attendees view
 */
function EventAttendeesPageContent(): React.ReactElement {
  const params = useParams();
  const eventId = params.eventId as string;

  return <EventAttendeesView eventId={eventId} />;
}

/**
 * Per-event attendee roster route, wrapped in Suspense for URL filter reading.
 *
 * @returns {React.ReactElement} Event attendees page
 */
export default function EventAttendeesPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Initializing attendee roster..." />}>
      <EventAttendeesPageContent />
    </Suspense>
  );
}
