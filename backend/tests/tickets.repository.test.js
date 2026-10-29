import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import * as ticketRepository from '../src/modules/tickets/repository.js';
import { prisma } from '../src/database/client.js';

describe('Ticket Types Repository', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('create', () => {
    it('should create a ticket type with Prisma.Decimal price', async () => {
      const input = {
        eventId: 'event-uuid-1',
        name: 'VIP Pass',
        description: 'VIP lounge access',
        price: 250,
        quantity: 50,
        purchaseLimit: 2,
      };

      const mockCreated = {
        id: 'tt-1',
        ...input,
        price: new Prisma.Decimal(250),
        soldQuantity: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(prisma.ticketType, 'create').mockResolvedValueOnce(mockCreated);

      const result = await ticketRepository.create(input);

      expect(prisma.ticketType.create).toHaveBeenCalledWith({
        data: {
          eventId: 'event-uuid-1',
          name: 'VIP Pass',
          description: 'VIP lounge access',
          price: expect.any(Prisma.Decimal),
          quantity: 50,
          purchaseLimit: 2,
        },
      });
      expect(result).toEqual(mockCreated);
    });
  });

  describe('findById', () => {
    it('should query findUnique with event relation details', async () => {
      const mockResult = {
        id: 'tt-1',
        name: 'Regular',
        event: {
          id: 'event-1',
          organizerId: 'org-1',
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
        },
      };

      vi.spyOn(prisma.ticketType, 'findUnique').mockResolvedValueOnce(mockResult);

      const result = await ticketRepository.findById('tt-1');

      expect(prisma.ticketType.findUnique).toHaveBeenCalledWith({
        where: { id: 'tt-1' },
        include: {
          event: {
            select: {
              id: true,
              organizerId: true,
              status: true,
              moderationStatus: true,
            },
          },
        },
      });
      expect(result).toEqual(mockResult);
    });
  });

  describe('findByIdWithLock', () => {
    it('should execute raw query with FOR UPDATE lock', async () => {
      const mockRow = {
        id: 'tt-1',
        eventId: 'event-1',
        name: 'Regular',
        price: '100.00',
        quantity: 100,
        soldQuantity: 10,
      };

      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValueOnce([mockRow]),
      };

      const result = await ticketRepository.findByIdWithLock('tt-1', mockTx);

      expect(mockTx.$queryRaw).toHaveBeenCalled();
      expect(result).toEqual(mockRow);
    });
  });

  describe('findManyByEventId', () => {
    it('should list ticket types ordered by creation time', async () => {
      const mockTiers = [
        { id: 'tt-1', name: 'Early Bird', createdAt: new Date() },
        { id: 'tt-2', name: 'Standard', createdAt: new Date() },
      ];

      vi.spyOn(prisma.ticketType, 'findMany').mockResolvedValueOnce(mockTiers);

      const result = await ticketRepository.findManyByEventId('event-1');

      expect(prisma.ticketType.findMany).toHaveBeenCalledWith({
        where: { eventId: 'event-1' },
        orderBy: { createdAt: 'asc' },
      });
      expect(result).toEqual(mockTiers);
    });
  });

  describe('update', () => {
    it('should update ticket type fields and convert numeric price to Decimal', async () => {
      const updatePayload = {
        name: 'Updated Name',
        price: 180.5,
        quantity: 120,
      };

      const mockUpdated = {
        id: 'tt-1',
        name: 'Updated Name',
        price: new Prisma.Decimal(180.5),
        quantity: 120,
      };

      vi.spyOn(prisma.ticketType, 'update').mockResolvedValueOnce(mockUpdated);

      const result = await ticketRepository.update('tt-1', updatePayload);

      expect(prisma.ticketType.update).toHaveBeenCalledWith({
        where: { id: 'tt-1' },
        data: {
          name: 'Updated Name',
          price: expect.any(Prisma.Decimal),
          quantity: 120,
        },
      });
      expect(result).toEqual(mockUpdated);
    });
  });

  describe('deleteById', () => {
    it('should call ticketType.delete with id', async () => {
      vi.spyOn(prisma.ticketType, 'delete').mockResolvedValueOnce({ id: 'tt-1' });

      const result = await ticketRepository.deleteById('tt-1');

      expect(prisma.ticketType.delete).toHaveBeenCalledWith({
        where: { id: 'tt-1' },
      });
      expect(result).toEqual({ id: 'tt-1' });
    });
  });

  describe('countByEventId', () => {
    it('should return count of ticket types for an event', async () => {
      vi.spyOn(prisma.ticketType, 'count').mockResolvedValueOnce(3);

      const count = await ticketRepository.countByEventId('event-1');

      expect(prisma.ticketType.count).toHaveBeenCalledWith({
        where: { eventId: 'event-1' },
      });
      expect(count).toBe(3);
    });
  });
});
