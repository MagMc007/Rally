/**
 * Order contracts mirrored from the Express order detail response.
 * Monetary amounts remain strings and every value is consumed exactly as returned by the backend.
 */

import type { ListResponse } from '@/types/api';
import type { PaymentStatus } from '@/types/common';

/**
 * Lifecycle values reported for an order.
 * CANCELLED is produced when a checkout hold expires and is presented as "Expired" in the UI.
 */
export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUNDED';

/** Status values carried by tickets issued for a paid order. */
export type IssuedTicketStatus = 'VALID' | 'USED' | 'CANCELLED';

/** Event projection embedded in an order's ticket tier. */
export interface OrderEvent {
  id: string;
  title: string;
  venue: string | null;
  city: string | null;
  location: string;
  policies?: string | null;
  startAt: string;
  endAt: string;
}

/** Ticket tier projection embedded in an order. */
export interface OrderTicketType {
  id: string;
  name: string;
  price: string;
  eventId: string;
  event?: OrderEvent;
}

/**
 * Latest payment projection attached to an order.
 * The id is the polling target while a payment is still pending.
 */
export interface OrderPayment {
  id: string;
  transactionId: string;
  amount: string;
  status: PaymentStatus;
  paymentMethod: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Ticket projection returned once an order reaches PAID status. */
export interface IssuedTicket {
  id: string;
  ticketCode: string;
  status: IssuedTicketStatus;
  checkedInAt: string | null;
  createdAt: string;
}

/**
 * Full order detail payload, including the latest payment and issued tickets.
 * Refund metadata that may leak from the backend is intentionally not modelled.
 */
export interface Order {
  id: string;
  userId: string;
  ticketTypeId: string;
  quantity: number;
  totalAmount: string;
  status: OrderStatus;
  expiresAt: string | null;
  remainingHoldSeconds: number;
  createdAt: string;
  updatedAt: string;
  ticketType: OrderTicketType | null;
  payment: OrderPayment | null;
  tickets: IssuedTicket[] | null;
}

/** Filters accepted when listing the authenticated user's orders. */
export interface OrderListQuery {
  status?: OrderStatus;
  page?: number;
  limit?: number;
}

/** Paginated order history delivered by the API layer after envelope unwrapping. */
export type OrderListResponse = ListResponse<Order>;

/** Payload accepted when creating an order and reserving a ticket hold. */
export interface CreateOrderRequest {
  ticketTypeId: string;
  quantity: number;
}

/**
 * Presentation states of the order screen.
 * These are derived from backend data; they are never persisted or promoted to payment confirmation.
 */
export type OrderViewState =
  | 'awaiting_payment'
  | 'confirming'
  | 'paid'
  | 'expired'
  | 'payment_failed'
  | 'unconfirmed';
