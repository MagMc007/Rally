import { describe, it, expect } from 'vitest';
import { createOrderSchema, MAX_ORDER_QUANTITY } from './orderSchema';

const TIER_ID = '550e8400-e29b-41d4-a716-446655440000';

describe('createOrderSchema', () => {
  it('accepts a valid tier identifier and quantity', () => {
    const result = createOrderSchema.safeParse({ ticketTypeId: TIER_ID, quantity: 2 });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ ticketTypeId: TIER_ID, quantity: 2 });
    }
  });

  it('accepts both quantity boundaries', () => {
    for (const quantity of [1, MAX_ORDER_QUANTITY]) {
      const result = createOrderSchema.safeParse({ ticketTypeId: TIER_ID, quantity });
      expect(result.success).toBe(true);
    }
  });

  it('rejects a quantity below the minimum', () => {
    const result = createOrderSchema.safeParse({ ticketTypeId: TIER_ID, quantity: 0 });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/at least 1/i);
    }
  });

  it('rejects a quantity above the per-order cap', () => {
    const result = createOrderSchema.safeParse({
      ticketTypeId: TIER_ID,
      quantity: MAX_ORDER_QUANTITY + 1,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/maximum order quantity/i);
    }
  });

  it('rejects a non-integer quantity', () => {
    const result = createOrderSchema.safeParse({ ticketTypeId: TIER_ID, quantity: 1.5 });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/must be an integer/i);
    }
  });

  it('rejects a malformed ticket tier identifier', () => {
    const result = createOrderSchema.safeParse({
      ticketTypeId: 'not-a-uuid',
      quantity: 1,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/invalid ticket tier id/i);
    }
  });

  it('rejects payloads missing required fields', () => {
    expect(createOrderSchema.safeParse({ quantity: 1 }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ticketTypeId: TIER_ID }).success).toBe(false);
  });
});
