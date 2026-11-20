import { describe, it, expect } from 'vitest';
import type { TicketTypeTier } from '../types/ticket.types';

describe('Ticket Management State & Business Logic', () => {
  const sampleTiers: TicketTypeTier[] = [
    {
      id: 'tier-1',
      eventId: 'evt-1111',
      name: 'General Admission',
      description: 'Standard access to festival grounds',
      price: '500.00',
      quantity: 200,
      soldQuantity: 45,
      available: 155,
      maxPurchasable: 6,
      purchaseLimit: 6,
      createdAt: '2026-11-18T10:00:00.000Z',
      updatedAt: '2026-11-18T10:00:00.000Z',
    },
    {
      id: 'tier-2',
      eventId: 'evt-1111',
      name: 'Free Community Entry',
      description: 'Complimentary pass for volunteers',
      price: '0.00',
      quantity: 50,
      soldQuantity: 0,
      available: 50,
      maxPurchasable: 2,
      purchaseLimit: 2,
      createdAt: '2026-11-18T10:00:00.000Z',
      updatedAt: '2026-11-18T10:00:00.000Z',
    },
  ];

  describe('Ticket tier deletion invariants', () => {
    const canDeleteTier = (tier: TicketTypeTier) => {
      return (tier.soldQuantity ?? 0) === 0;
    };

    it('prohibits deleting a tier with existing sales or reservations', () => {
      expect(canDeleteTier(sampleTiers[0])).toBe(false);
    });

    it('allows deleting an unsold tier with 0 sales', () => {
      expect(canDeleteTier(sampleTiers[1])).toBe(true);
    });
  });

  describe('Capacity adjustment constraints', () => {
    const isCapacityValidOnEdit = (tier: TicketTypeTier, newCapacity: number) => {
      return newCapacity >= (tier.soldQuantity ?? 0);
    };

    it('rejects reducing capacity below currently sold quantity', () => {
      // Tier has 45 sold; cannot reduce capacity to 40
      expect(isCapacityValidOnEdit(sampleTiers[0], 40)).toBe(false);
      expect(isCapacityValidOnEdit(sampleTiers[0], 44)).toBe(false);
    });

    it('allows increasing capacity or keeping it equal to sold count', () => {
      expect(isCapacityValidOnEdit(sampleTiers[0], 45)).toBe(true);
      expect(isCapacityValidOnEdit(sampleTiers[0], 250)).toBe(true);
    });
  });

  describe('Pricing and free tier handling', () => {
    const isFreeTier = (price: string | number) => {
      return Number(price) === 0;
    };

    it('accurately identifies free ticket tiers', () => {
      expect(isFreeTier('0')).toBe(true);
      expect(isFreeTier('0.00')).toBe(true);
      expect(isFreeTier(0)).toBe(true);
      expect(isFreeTier('500.00')).toBe(false);
    });
  });
});

