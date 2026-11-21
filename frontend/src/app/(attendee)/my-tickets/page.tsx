import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared';
import { MyTicketsView } from '@/features/tickets/components/MyTicketsView';

export const metadata = {
  title: 'My Tickets | Rally',
};

/**
 * Attendee ticket wallet route.
 * The view is Suspense-bounded because it reads filters from the URL.
 *
 * @returns {React.ReactElement} My tickets page
 */
export default function MyTicketsPage(): React.ReactElement {
  return (
    <Suspense
      fallback={
        <div className="attendee-page-body">
          <div className="attendee-wrap">
            <LoadingState variant="card" message="Loading your tickets..." />
          </div>
        </div>
      }
    >
      <MyTicketsView />
    </Suspense>
  );
}
