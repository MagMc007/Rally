import React, { Suspense } from 'react';
import { LoadingState } from '@/components/shared';
import { OrdersHistoryView } from '@/features/orders/components/OrdersHistoryView';

export const metadata = {
  title: 'My Orders | Rally',
};

/**
 * Attendee order history route.
 * The view is Suspense-bounded because it reads filters from the URL.
 *
 * @returns {React.ReactElement} Orders page
 */
export default function OrdersPage(): React.ReactElement {
  return (
    <Suspense
      fallback={
        <div className="attendee-page-body">
          <div className="attendee-wrap">
            <LoadingState variant="card" message="Loading your orders..." />
          </div>
        </div>
      }
    >
      <OrdersHistoryView />
    </Suspense>
  );
}
