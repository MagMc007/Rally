'use client';

import React, { Suspense, useCallback, useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useParams, useSearchParams, notFound } from 'next/navigation';
import { ErrorState, ForbiddenState, LoadingState } from '@/components/shared';
import {
  OrderStatusPanel,
  resolveOrderViewState,
  useGetOrderQuery,
  useOrderPolling,
} from '@/features/orders';
import { useLazyGetPaymentQuery } from '@/features/payments';
import { baseApi } from '@/lib/api/baseApi';
import { ROUTES } from '@/lib/constants/routes';
import { useAppDispatch } from '@/store/hooks';
import type { ApiError } from '@/types/api';

const emptySubscribe = () => () => {};

/**
 * Loads an order and renders the state derived from its backend payload.
 * The checkout return flag only selects the confirming presentation; it never confirms payment.
 *
 * @returns {React.ReactElement | null} Order detail view or a shared error state
 */
function OrderDetailContent(): React.ReactElement | null {
  const params = useParams();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const orderId = params.orderId as string;
  const justReturned = searchParams.get('checkout') === 'returned';

  const { data: order, isLoading, isFetching, error, refetch } = useGetOrderQuery(orderId, {
    skip: !orderId,
    refetchOnFocus: true,
  });

  const viewState = order && isClient ? resolveOrderViewState({ order, justReturned }) : null;

  useEffect(() => {
    if (viewState === 'expired' && order?.ticketType?.eventId) {
      dispatch(
        baseApi.util.invalidateTags([
          { type: 'TicketType', id: order.ticketType.eventId },
        ])
      );
    }
  }, [viewState, order?.ticketType?.eventId, dispatch]);

  const [triggerPayment] = useLazyGetPaymentQuery();
  const paymentId = order?.payment?.id ?? null;

  const pollOrder = useCallback(() => {
    void refetch();
    if (paymentId) {
      void triggerPayment(paymentId);
    }
  }, [refetch, paymentId, triggerPayment]);

  const hasTerminalState =
    viewState === 'paid' ||
    viewState === 'expired' ||
    viewState === 'unconfirmed' ||
    viewState === 'payment_failed';

  const { hasTimedOut } = useOrderPolling({
    enabled: isClient && (justReturned || viewState === 'confirming'),
    shouldStop: hasTerminalState,
    onPoll: pollOrder,
  });

  if (!isClient || isLoading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading your order..." />
      </div>
    );
  }

  const apiError = error as ApiError | undefined;

  if (apiError?.status === 403) {
    return (
      <ForbiddenState
        title="This is not your order"
        message="Orders are private to the account that placed them. Return home to view your own orders."
      />
    );
  }

  if (apiError?.status === 404) {
    notFound();
  }

  if (!order || !viewState) {
    return (
      <div className="py-16">
        <ErrorState
          title="Order unavailable"
          error={apiError}
          onRetry={() => {
            void refetch();
          }}
          isRetrying={isFetching}
        />
      </div>
    );
  }

  return (
    <div className="attendee-page-body">
      <div className="attendee-wrap">
        <Link href={ROUTES.ATTENDEE.ORDERS} className="event-back-btn">
          <ArrowLeft size={16} />
          MY ORDERS
        </Link>

        <OrderStatusPanel
          order={order}
          viewState={viewState}
          hasTimedOut={hasTimedOut}
          onOrderExpire={() => {
            void refetch();
          }}
        />
      </div>
    </div>
  );
}

/**
 * Order hold, payment return and final status page.
 * Suspense-bounded because it reads the checkout return flag from the URL.
 *
 * @returns {React.ReactElement} Order detail page
 */
export default function OrderDetailPage(): React.ReactElement {
  return (
    <Suspense
      fallback={
        <div className="py-16">
          <LoadingState message="Loading your order..." />
        </div>
      }
    >
      <OrderDetailContent />
    </Suspense>
  );
}
