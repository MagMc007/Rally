'use client';

import React, { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { LoadingState } from '@/components/shared/LoadingState';
import { EventSalesView } from '@/features/organizer/components/EventSalesView';

/**
 * Inner route component reading the event id from the path.
 *
 * @returns {React.ReactElement} Event sales view
 */
function EventSalesPageContent(): React.ReactElement {
  const params = useParams();
  const eventId = params.eventId as string;

  return <EventSalesView eventId={eventId} />;
}

/**
 * Per-event sales report route, wrapped in Suspense for URL filter reading.
 *
 * @returns {React.ReactElement} Event sales page
 */
export default function EventSalesPage(): React.ReactElement {
  return (
    <Suspense fallback={<LoadingState message="Initializing sales report..." />}>
      <EventSalesPageContent />
    </Suspense>
  );
}
