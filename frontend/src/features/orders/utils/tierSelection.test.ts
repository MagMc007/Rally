import { describe, it, expect } from 'vitest';
import type { TicketTypeTier } from '@/features/events';
import { MAX_ORDER_QUANTITY } from '../schemas/orderSchema';
import { getTierCeiling } from './tierSelection';

function buildTier(overrides: Partial<TicketTypeTier> = {}): TicketTypeTier {
  return {
    id: 'tier-uuid-1',
    eventId: 'event-uuid-1',
    name: 'General Admission',
    description: null,
    price: '800.00',
    quantity: 100,
    soldQuantity: 40,
    available: 60,
    maxPurchasable: 4,
    purchaseLimit: 4,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
    ...overrides,
  };
}

describe('getTierCeiling', () => {
  it('uses the backend-provided ceiling when it is the smallest bound', () => {
    expect(getTierCeiling(buildTier({ available: 60, maxPurchasable: 4 }))).toBe(4);
  });

  it('never exceeds live availability', () => {
    expect(getTierCeiling(buildTier({ available: 2, maxPurchasable: 6 }))).toBe(2);
  });

  it('never exceeds the per-order cap', () => {
    expect(getTierCeiling(buildTier({ available: 50, maxPurchasable: 50 }))).toBe(
      MAX_ORDER_QUANTITY
    );
  });

  it('falls back to availability and the cap when the ceiling is absent', () => {
    expect(
      getTierCeiling(buildTier({ available: 3, maxPurchasable: undefined }))
    ).toBe(3);
  });

  it('returns zero for sold-out or negative values', () => {
    expect(getTierCeiling(buildTier({ available: 0 }))).toBe(0);
    expect(getTierCeiling(buildTier({ available: -5, maxPurchasable: -1 }))).toBe(0);
  });
});
