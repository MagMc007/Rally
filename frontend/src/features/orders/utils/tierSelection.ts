import type { TicketTypeTier } from '@/features/events';
import { MAX_ORDER_QUANTITY } from '../schemas/orderSchema';

/**
 * Computes the largest quantity a caller may request for a ticket tier.
 * The backend-provided ceiling is preferred; the fallback mirrors the public availability formula.
 *
 * @param {TicketTypeTier} tier Ticket tier being evaluated
 * @returns {number} Non-negative quantity ceiling
 */
export function getTierCeiling(tier: TicketTypeTier): number {
  const fallback = Math.max(0, Math.min(tier.available, MAX_ORDER_QUANTITY));
  return Math.max(0, Math.min(tier.maxPurchasable ?? fallback, fallback));
}
