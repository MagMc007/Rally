'use client';

import React, { Suspense, useSyncExternalStore } from 'react';
import { useParams } from 'next/navigation';
import { LoadingState } from '@/components/shared';
import { TicketDetailView } from '@/features/tickets/components/TicketDetailView';

const emptySubscribe = () => () => {};

/**
 * Reads the ticket identifier from the route after the client mounts.
 *
 * @returns {React.ReactElement} Ticket detail route content
 */
function TicketDetailContent(): React.ReactElement {
  const params = useParams();
  const ticketId = params.ticketId as string;
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);

  if (!isClient || !ticketId) {
    return (
      <div className="py-16">
        <LoadingState variant="card" message="Loading your ticket..." />
      </div>
    );
  }

  return <TicketDetailView ticketId={ticketId} />;
}

/**
 * Individual ticket pass and signed QR route.
 *
 * @returns {React.ReactElement} Ticket detail page
 */
export default function TicketDetailPage(): React.ReactElement {
  return (
    <Suspense
      fallback={
        <div className="py-16">
          <LoadingState variant="card" message="Loading your ticket..." />
        </div>
      }
    >
      <TicketDetailContent />
    </Suspense>
  );
}
