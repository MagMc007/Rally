'use client';

import React from 'react';
import { Loader2, Lock } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useStartPayment } from '../hooks/useStartPayment';

export interface PayButtonProps {
  orderId: string;
  amount: string;
  disabled?: boolean;
}

/**
 * Renders the hosted-checkout trigger with idle, processing and failed presentations.
 *
 * @param {PayButtonProps} props Order to pay for, display amount and external disabled flag
 * @returns {React.ReactElement} Checkout button and any inline failure message
 */
export function PayButton({
  orderId,
  amount,
  disabled = false,
}: PayButtonProps): React.ReactElement {
  const { startPayment, isStarting, error } = useStartPayment();

  return (
    <div className="grid gap-2">
      <button
        type="button"
        disabled={disabled || isStarting}
        onClick={() => {
          void startPayment(orderId);
        }}
        className={cn('get-tickets-action-btn !mb-0 inline-flex items-center justify-center gap-2')}
      >
        {isStarting ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            AUTHORIZING CHAPA...
          </>
        ) : (
          <>
            <Lock size={16} />
            {error ? 'TRY AGAIN WITH CHAPA' : `PAY ETB ${Number(amount).toLocaleString()} WITH CHAPA`}
          </>
        )}
      </button>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-[#ff6b6b]/40 bg-[#ff6b6b]/10 p-3 font-mono text-[0.72rem] leading-relaxed text-[#ff6b6b]"
        >
          {error.message}
        </p>
      )}
    </div>
  );
}
