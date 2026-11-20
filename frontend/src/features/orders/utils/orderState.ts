import type { Order, OrderViewState } from '../types/order.types';

export interface OrderStateInput {
  order: Order;
  now?: number;
  justReturned?: boolean;
}

/**
 * Derives the presentation state of an order from backend data only.
 * Expiry is read from the hold counter supplied by the API; a caller may pass a clock
 * for an additional timestamp comparison. A successful payment never promotes the order
 * to PAID on the client; that transition comes exclusively from the API.
 *
 * @param {OrderStateInput} input Order payload, optional clock and checkout return flag
 * @returns {OrderViewState} State used by the order view to render its panel
 */
export function resolveOrderViewState({
  order,
  now,
  justReturned = false,
}: OrderStateInput): OrderViewState {
  if (order.status === 'PAID') {
    return 'paid';
  }

  if (order.status === 'REFUNDED') {
    return 'unconfirmed';
  }

  if (order.status === 'CANCELLED') {
    return 'expired';
  }

  if (order.status === 'PENDING') {
    const holdExpired =
      order.remainingHoldSeconds <= 0 ||
      (now !== undefined &&
        order.expiresAt !== null &&
        Date.parse(order.expiresAt) <= now);

    if (holdExpired) {
      return 'expired';
    }

    if (order.payment?.status === 'FAILED') {
      return 'payment_failed';
    }

    if (order.payment?.status === 'SUCCESS' || justReturned) {
      return 'confirming';
    }

    return 'awaiting_payment';
  }

  return 'unconfirmed';
}
