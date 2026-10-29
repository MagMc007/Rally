import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import * as ticketService from '../src/modules/tickets/service.js';
import * as ticketRepository from '../src/modules/tickets/repository.js';
import * as eventRepository from '../src/modules/events/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  ValidationError,
} from '../src/utils/errors.js';
import { EVENT_STATUS, MODERATION_STATUS } from '../src/modules/events/constants.js';

describe('Ticket Types Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('createTicketType', () => {
    const callerOrganizer = { id: 'u-org-1', role: 'ORGANIZER' };
    const mockEvent = {
      id: 'e-1',
      organizerId: 'u-org-1',
      status: EVENT_STATUS.DRAFT,
      moderationStatus: MODERATION_STATUS.APPROVED,
    };
    const inputData = {
      name: 'Early Bird',
      description: 'First 100 tickets',
      price: 100,
      quantity: 100,
      purchaseLimit: 5,
    };

    it('should create a ticket type, log audit, and return formatted response', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'create').mockResolvedValueOnce({
        id: 'tt-1',
        eventId: 'e-1',
        ...inputData,
        price: new Prisma.Decimal(100),
        soldQuantity: 0,
        createdAt: new Date('2026-11-01T10:00:00Z'),
        updatedAt: new Date('2026-11-01T10:00:00Z'),
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await ticketService.createTicketType({
        eventId: 'e-1',
        callerUser: callerOrganizer,
        data: inputData,
        auditContext: { ip: '127.0.0.1' },
      });

      expect(ticketRepository.create).toHaveBeenCalledWith({
        eventId: 'e-1',
        name: 'Early Bird',
        description: 'First 100 tickets',
        price: 100,
        quantity: 100,
        purchaseLimit: 5,
      });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'TICKET_TYPE_CREATED',
          entityId: 'tt-1',
        })
      );
      expect(result).toMatchObject({
        id: 'tt-1',
        eventId: 'e-1',
        name: 'Early Bird',
        price: '100.00',
        quantity: 100,
        soldQuantity: 0,
        available: 100,
      });
    });

    it('should throw NotFoundError if target event does not exist', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(null);

      await expect(
        ticketService.createTicketType({
          eventId: 'e-unknown',
          callerUser: callerOrganizer,
          data: inputData,
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ForbiddenError if caller does not own the event', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        ...mockEvent,
        organizerId: 'u-different-org',
      });

      await expect(
        ticketService.createTicketType({
          eventId: 'e-1',
          callerUser: callerOrganizer,
          data: inputData,
        })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw ConflictError if event is CANCELLED or COMPLETED', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        ...mockEvent,
        status: EVENT_STATUS.CANCELLED,
      });

      await expect(
        ticketService.createTicketType({
          eventId: 'e-1',
          callerUser: callerOrganizer,
          data: inputData,
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('listTicketTypes', () => {
    it('should list ticket types for published event to public callers', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-pub',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.PUBLISHED,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      vi.spyOn(ticketRepository, 'findManyByEventId').mockResolvedValueOnce([
        {
          id: 'tt-1',
          eventId: 'e-pub',
          name: 'General',
          price: new Prisma.Decimal(50),
          quantity: 200,
          soldQuantity: 50,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const result = await ticketService.listTicketTypes({ eventId: 'e-pub' });

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        name: 'General',
        price: '50.00',
        available: 150,
      });
    });

    it('should hide draft event ticket types from unauthenticated public callers', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-draft',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      await expect(
        ticketService.listTicketTypes({ eventId: 'e-draft' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should allow event owner to list ticket types for draft event', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-draft',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      vi.spyOn(ticketRepository, 'findManyByEventId').mockResolvedValueOnce([]);

      const result = await ticketService.listTicketTypes({
        eventId: 'e-draft',
        callerUser: { id: 'u-org-1', role: 'ORGANIZER' },
      });

      expect(result).toEqual([]);
    });
  });

  describe('updateTicketType', () => {
    const callerOrganizer = { id: 'u-org-1', role: 'ORGANIZER' };
    const mockExisting = {
      id: 'tt-1',
      eventId: 'e-1',
      name: 'Tier A',
      price: new Prisma.Decimal(100),
      quantity: 100,
      soldQuantity: 30,
      purchaseLimit: 4,
      event: {
        id: 'e-1',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.PUBLISHED,
      },
    };

    it('should update non-quantity fields directly and record audit', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(ticketRepository, 'update').mockResolvedValueOnce({
        ...mockExisting,
        name: 'Tier A Plus',
        price: new Prisma.Decimal(120),
        updatedAt: new Date(),
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await ticketService.updateTicketType({
        id: 'tt-1',
        callerUser: callerOrganizer,
        data: { name: 'Tier A Plus', price: 120 },
      });

      expect(ticketRepository.update).toHaveBeenCalledWith('tt-1', {
        name: 'Tier A Plus',
        price: 120,
      });
      expect(result.name).toBe('Tier A Plus');
      expect(result.price).toBe('120.00');
    });

    it('should reject quantity reduction below sold_quantity', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(ticketRepository, 'findByIdWithLock').mockResolvedValueOnce(mockExisting);

      await expect(
        ticketService.updateTicketType({
          id: 'tt-1',
          callerUser: callerOrganizer,
          data: { quantity: 20 }, // sold is 30
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ForbiddenError if caller does not own the event', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce({
        ...mockExisting,
        event: { ...mockExisting.event, organizerId: 'other-org' },
      });

      await expect(
        ticketService.updateTicketType({
          id: 'tt-1',
          callerUser: callerOrganizer,
          data: { name: 'New Name' },
        })
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('deleteTicketType', () => {
    const callerOrganizer = { id: 'u-org-1', role: 'ORGANIZER' };
    const mockExisting = {
      id: 'tt-1',
      eventId: 'e-1',
      name: 'Unsold Tier',
      soldQuantity: 0,
      event: {
        id: 'e-1',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.DRAFT,
      },
    };

    it('should delete unsold ticket type and record audit', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(ticketRepository, 'deleteById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      await ticketService.deleteTicketType({
        id: 'tt-1',
        callerUser: callerOrganizer,
      });

      expect(ticketRepository.deleteById).toHaveBeenCalledWith('tt-1');
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'TICKET_TYPE_DELETED',
          entityId: 'tt-1',
        })
      );
    });

    it('should reject deletion if tickets have been sold', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce({
        ...mockExisting,
        soldQuantity: 5,
      });

      await expect(
        ticketService.deleteTicketType({
          id: 'tt-1',
          callerUser: callerOrganizer,
        })
      ).rejects.toThrow(ConflictError);
    });
  });
});
