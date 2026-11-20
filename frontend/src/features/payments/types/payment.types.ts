/**
 * Payment contracts mirrored from the Express payment endpoints.
 * Checkout navigation is driven by checkoutUrl only after it passes the URL allowlist check.
 */

import type { PaymentStatus } from '@/types/common';

/** Payload accepted when initiating a hosted checkout for a held order. */
export interface InitiatePaymentRequest {
  orderId: string;
}

/** Response returned after a checkout session has been created. */
export interface InitiatePaymentResponse {
  paymentId: string;
  orderId: string;
  transactionId: string;
  checkoutUrl: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
}

/** Order projection embedded in a payment detail response. */
export interface PaymentOrder {
  id: string;
  status: string;
  totalAmount: string;
  ticketType?: {
    id: string;
    name: string;
    event?: {
      id: string;
      title: string;
      venue: string | null;
      city: string | null;
      location: string;
      policies?: string | null;
    };
  };
}

/** Payment detail payload returned by the payment status endpoint. */
export interface PaymentDetails {
  id: string;
  orderId: string;
  transactionId: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
  paymentMethod: string | null;
  platformFee: string;
  organizerAmount: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  order?: PaymentOrder;
}
