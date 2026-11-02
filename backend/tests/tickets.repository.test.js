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

  describe('createManyTickets', () => {
    it('should call prisma.ticket.createMany with data array', async () => {
      const tickets = [
        { id: 'tk-1', orderId: 'o-1', eventId: 'e-1', ticketCode: 'RLY-1', qrToken: 'token-1' },
        { id: 'tk-2', orderId: 'o-1', eventId: 'e-1', ticketCode: 'RLY-2', qrToken: 'token-2' },
      ];

      vi.spyOn(prisma.ticket, 'createMany').mockResolvedValueOnce({ count: 2 });

      const result = await ticketRepository.createManyTickets(tickets);

      expect(prisma.ticket.createMany).toHaveBeenCalledWith({
        data: tickets,
      });
      expect(result.count).toBe(2);
    });
  });

  describe('findTicketById', () => {
    it('should query findUnique with event and order relations', async () => {
      const mockTicket = { id: 'tk-1', ticketCode: 'RLY-TEST' };
      vi.spyOn(prisma.ticket, 'findUnique').mockResolvedValueOnce(mockTicket);

      const result = await ticketRepository.findTicketById('tk-1');

      expect(prisma.ticket.findUnique).toHaveBeenCalledWith({
        where: { id: 'tk-1' },
        include: expect.objectContaining({
          event: expect.any(Object),
          order: expect.any(Object),
        }),
      });
      expect(result).toBe(mockTicket);
    });
  });

  describe('atomicCheckIn', () => {
    it('should update valid ticket to USED with database timestamp', async () => {
      const mockTx = {
        ticket: {
          updateMany: vi.fn().mockResolvedValueOnce({ count: 1 }),
        },
      };
      const now = new Date('2026-11-02T16:00:00Z');

      const count = await ticketRepository.atomicCheckIn('tk-1', 'e-1', now, mockTx);

      expect(mockTx.ticket.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'tk-1',
          eventId: 'e-1',
          status: 'VALID',
        },
        data: {
          status: 'USED',
          checkedInAt: now,
        },
      });
      expect(count).toBe(1);
    });
  });

  describe('cancelTicketsByEventId', () => {
    it('should set status to CANCELLED for all uncancelled tickets', async () => {
      const mockTx = {
        ticket: {
          updateMany: vi.fn().mockResolvedValueOnce({ count: 5 }),
        },
      };

      const result = await ticketRepository.cancelTicketsByEventId('e-1', mockTx);

      expect(mockTx.ticket.updateMany).toHaveBeenCalledWith({
        where: {
          eventId: 'e-1',
          status: { not: 'CANCELLED' },
        },
        data: {
          status: 'CANCELLED',
        },
      });
      expect(result.count).toBe(5);
    });
  });
});
