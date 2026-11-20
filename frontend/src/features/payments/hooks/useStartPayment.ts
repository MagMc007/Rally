'use client';

import { useCallback, useRef, useState } from 'react';
import {
  resolveErrorDisplay,
  type ResolvedError,
} from '@/lib/constants/error-codes';
import { assertSafeCheckoutUrl } from '@/lib/utils/url';
import { useInitiatePaymentMutation } from '../api/paymentsApi';

export interface StartPaymentResult {
  startPayment: (orderId: string) => Promise<void>;
  isStarting: boolean;
  error: ResolvedError | null;
}

/**
 * Initiates a hosted checkout and redirects the browser to the validated URL.
 * An existing pending payment is returned by the API and is handled without extra logic.
 *
 * @returns {StartPaymentResult} Trigger, pending state and last resolution error
 */
export function useStartPayment(): StartPaymentResult {
  const [initiatePayment, { isLoading }] = useInitiatePaymentMutation();
  const [error, setError] = useState<ResolvedError | null>(null);
  const startingRef = useRef(false);

  const startPayment = useCallback(
    async (orderId: string) => {
      if (startingRef.current) {
        return;
      }
      startingRef.current = true;
      setError(null);

      try {
        const session = await initiatePayment({ orderId }).unwrap();
        const safeCheckoutUrl = assertSafeCheckoutUrl(session.checkoutUrl);
        window.location.assign(safeCheckoutUrl);
      } catch (failure) {
        setError(resolveErrorDisplay(failure));
      } finally {
        startingRef.current = false;
      }
    },
    [initiatePayment]
  );

  return { startPayment, isStarting: isLoading, error };
}
