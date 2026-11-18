import { describe, it, expect } from 'vitest';
import {
  createTicketTypeSchema,
  updateTicketTypeSchema,
} from './ticketTypeSchema';

describe('createTicketTypeSchema', () => {
  const validTier = {
    name: 'General Admission',
    description: 'Standard access to festival grounds and main stage.',
    price: '450.00',
    quantity: 200,
    purchaseLimit: 6,
  };

  it('validates a correct ticket tier creation payload', () => {
    const result = createTicketTypeSchema.safeParse(validTier);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('General Admission');
      expect(result.data.price).toBe('450.00');
      expect(result.data.quantity).toBe(200);
      expect(result.data.purchaseLimit).toBe(6);
    }
  });

  it('validates a free ticket tier with price "0" and "0.00"', () => {
    const freeTier1 = createTicketTypeSchema.safeParse({
      ...validTier,
      price: '0',
    });
    expect(freeTier1.success).toBe(true);

    const freeTier2 = createTicketTypeSchema.safeParse({
      ...validTier,
      price: '0.00',
    });
    expect(freeTier2.success).toBe(true);
  });

  describe('name validation', () => {
    it('rejects empty tier name', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validTier,
        name: '   ',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/must not be empty/i);
      }
    });

    it('rejects tier name exceeding 100 characters', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validTier,
        name: 'A'.repeat(101),
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/not exceed 100 characters/i);
      }
    });
  });

  describe('price validation', () => {
    it('rejects negative price amounts', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validTier,
        price: '-50.00',
      });
      expect(result.success).toBe(false);
    });

    it('rejects price with more than 2 decimal places', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validTier,
        price: '45.123',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/at most 2 decimal places/i);
      }
    });

    it('rejects currency symbols or letters in price', () => {
      const resultWithSymbol = createTicketTypeSchema.safeParse({
        ...validTier,
        price: 'ETB 50',
      });
      expect(resultWithSymbol.success).toBe(false);

      const resultWithAlpha = createTicketTypeSchema.safeParse({
        ...validTier,
        price: 'free',
      });
      expect(resultWithAlpha.success).toBe(false);
    });
  });

  describe('quantity and purchase limit validation', () => {
    it('rejects quantity of 0 or negative', () => {
      const resultZero = createTicketTypeSchema.safeParse({
        ...validTier,
        quantity: 0,
      });
      expect(resultZero.success).toBe(false);

      const resultNeg = createTicketTypeSchema.safeParse({
        ...validTier,
        quantity: -5,
      });
      expect(resultNeg.success).toBe(false);
    });

    it('rejects non-integer quantity', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validTier,
        quantity: 12.5,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/must be an integer/i);
      }
    });

    it('allows omitting purchaseLimit or passing null', () => {
      const resultNoLimit = createTicketTypeSchema.safeParse({
        name: 'Open Entry',
        price: '100',
        quantity: 50,
      });
      expect(resultNoLimit.success).toBe(true);

      const resultNullLimit = createTicketTypeSchema.safeParse({
        name: 'Open Entry',
        price: '100',
        quantity: 50,
        purchaseLimit: null,
      });
      expect(resultNullLimit.success).toBe(true);
    });

    it('rejects non-positive purchaseLimit', () => {
      const resultZero = createTicketTypeSchema.safeParse({
        ...validTier,
        purchaseLimit: 0,
      });
      expect(resultZero.success).toBe(false);
    });
  });
});

describe('updateTicketTypeSchema', () => {
  it('validates single field updates', () => {
    const result = updateTicketTypeSchema.safeParse({
      price: '550.00',
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty update payload', () => {
    const result = updateTicketTypeSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/at least one field must be provided/i);
    }
  });

  it('validates price formatting during update', () => {
    const result = updateTicketTypeSchema.safeParse({
      price: 'invalid-price',
    });
    expect(result.success).toBe(false);
  });
});

