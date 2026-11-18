import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as eventService from '../src/modules/events/service.js';
import * as eventRepository from '../src/modules/events/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import * as usersRepository from '../src/modules/users/repository.js';
import * as ticketRepository from '../src/modules/tickets/repository.js';
import { notify } from '../src/modules/notifications/service.js';
import {
  ForbiddenError,
  NotFoundError,
  ConflictError,
  UnauthorizedError,
} from '../src/utils/errors.js';
import { EVENT_STATUS, MODERATION_STATUS, MODERATION_ACTIONS } from '../src/modules/events/constants.js';

describe('Events Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('createEvent', () => {
    const validData = {
      title: 'Dev Summit 2026',
      description: 'Dev conference',
      category: 'TECHNOLOGY',
      location: 'Grand Ballroom',
      startAt: new Date(Date.now() + 86400000).toISOString(),
      endAt: new Date(Date.now() + 172800000).toISOString(),
    };

    it('should create an event in DRAFT status, record audit, and dispatch notification', async () => {
      const mockCreated = {
        id: 'e-1',
        organizerId: 'u-org-1',
        ...validData,
        status: 'DRAFT',
        moderationStatus: 'APPROVED',
        startAt: new Date(validData.startAt),
        endAt: new Date(validData.endAt),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'create').mockResolvedValueOnce(mockCreated);
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({ id: 'u-org-1', name: 'Alice Org' });
      vi.spyOn(notify, 'eventCreated').mockResolvedValueOnce({ enqueued: true });

      const result = await eventService.createEvent({
        organizerId: 'u-org-1',
        userEmail: 'org@example.com',
        userRole: 'ORGANIZER',
        data: validData,
        auditContext: { ip: '127.0.0.1' },
      });

      expect(eventRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizerId: 'u-org-1',
          status: 'DRAFT',
        })
      );
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u-org-1',
          action: 'EVENT_CREATED',
          entityId: 'e-1',
        })
      );
      expect(notify.eventCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'org@example.com',
          userId: 'u-org-1',
          eventId: 'e-1',
        })
      );
      expect(result.id).toBe('e-1');
      expect(result.status).toBe('DRAFT');
    });

    it('should throw ForbiddenError if caller role is USER', async () => {
      const createSpy = vi.spyOn(eventRepository, 'create');

      await expect(
        eventService.createEvent({
          organizerId: 'u-1',
          userEmail: 'user@example.com',
          userRole: 'USER',
          data: validData,
        })
      ).rejects.toThrow(ForbiddenError);

      expect(createSpy).not.toHaveBeenCalled();
    });
  });

  describe('getEventDetails', () => {
    it('should return published event details to public callers', async () => {
      const mockEvent = {
        id: 'e-pub',
        organizerId: 'u-org',
        title: 'Public Festival',
        status: EVENT_STATUS.PUBLISHED,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);

      const result = await eventService.getEventDetails('e-pub', null);

      expect(result.id).toBe('e-pub');
      expect(result.status).toBe(EVENT_STATUS.PUBLISHED);
    });

    it('should throw NotFoundError if event is not found', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(null);

      await expect(eventService.getEventDetails('missing', null)).rejects.toThrow(NotFoundError);
    });

    it('should hide DRAFT events from unprivileged public callers (NotFoundError)', async () => {
      const draftEvent = {
        id: 'e-draft',
        organizerId: 'u-org',
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(draftEvent);

      // Caller is a different user
      await expect(
        eventService.getEventDetails('e-draft', { id: 'other-user', role: 'USER' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should allow event owner to view their own DRAFT event', async () => {
      const draftEvent = {
        id: 'e-draft',
        organizerId: 'u-org',
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(draftEvent);

      const result = await eventService.getEventDetails('e-draft', { id: 'u-org', role: 'ORGANIZER' });
      expect(result.id).toBe('e-draft');
    });
  });

  describe('discoverEvents', () => {
    it('should return public events with pagination metadata', async () => {
      const mockEvents = [
        {
          id: 'e-1',
          title: 'Concert',
          status: EVENT_STATUS.PUBLISHED,
          startAt: new Date(),
          endAt: new Date(),
        },
      ];

      vi.spyOn(eventRepository, 'listPublic').mockResolvedValueOnce({
        events: mockEvents,
        total: 1,
      });

      const result = await eventService.discoverEvents({ page: 1, limit: 10 });

      expect(eventRepository.listPublic).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 10, offset: 0 })
      );
      expect(result.events.length).toBe(1);
      expect(result.meta.total).toBe(1);
    });

    it('should support mine=true for authenticated organizers', async () => {
      const mockEvents = [
        {
          id: 'e-mine-1',
          organizerId: 'u-org',
          status: EVENT_STATUS.DRAFT,
          startAt: new Date(),
          endAt: new Date(),
        },
      ];

      vi.spyOn(eventRepository, 'listOrganizerEvents').mockResolvedValueOnce({
        events: mockEvents,
        total: 1,
      });

      const result = await eventService.discoverEvents(
        { mine: true, page: 1, limit: 10 },
        { id: 'u-org', role: 'ORGANIZER' }
      );

      expect(eventRepository.listOrganizerEvents).toHaveBeenCalledWith({
        organizerId: 'u-org',
        status: undefined,
        limit: 10,
        offset: 0,
      });
      expect(result.events[0].id).toBe('e-mine-1');
    });

    it('should compute ticket aggregates (hasSales, totalSold, totalCapacity, grossRevenue, ticketTypes) on organizer events', async () => {
      const mockEvents = [
        {
          id: 'e-mine-sales',
          organizerId: 'u-org',
          status: EVENT_STATUS.PUBLISHED,
          startAt: new Date(),
          endAt: new Date(),
          ticketTypes: [
            { id: 'tt-vip', name: 'VIP', price: 150, quantity: 20, soldQuantity: 5 },
            { id: 'tt-reg', name: 'Regular', price: 50, quantity: 100, soldQuantity: 20 },
          ],
        },
      ];

      vi.spyOn(eventRepository, 'listOrganizerEvents').mockResolvedValueOnce({
        events: mockEvents,
        total: 1,
      });

      const result = await eventService.discoverEvents(
        { mine: true, page: 1, limit: 10 },
        { id: 'u-org', role: 'ORGANIZER' }
      );

      const event = result.events[0];
      expect(event.hasSales).toBe(true);
      expect(event.totalSold).toBe(25);
      expect(event.totalCapacity).toBe(120);
      expect(event.grossRevenue).toBe('1750.00'); // (5 * 150) + (20 * 50) = 750 + 1000 = 1750.00
      expect(event.ticketTypes).toHaveLength(2);
      expect(event.ticketTypes[0]).toMatchObject({
        id: 'tt-vip',
        name: 'VIP',
        price: '150.00',
        quantity: 20,
        soldQuantity: 5,
        available: 15,
      });
      expect(event.ticketTypesSummary).toHaveLength(2);
      expect(event.ticketTypesSummary[0]).toMatchObject({
        id: 'tt-vip',
        name: 'VIP',
        price: '150.00',
        available: 15,
      });
    });

    it('should reject mine=true if caller is not authenticated', async () => {
      await expect(eventService.discoverEvents({ mine: true }, null)).rejects.toThrow(
        UnauthorizedError
      );
    });
  });

  describe('updateEvent', () => {
    it('should allow owner to update event fields and record audit', async () => {
      const mockEvent = {
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.DRAFT,
        startAt: new Date('2026-11-01T10:00:00Z'),
        endAt: new Date('2026-11-01T18:00:00Z'),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(eventRepository, 'update').mockResolvedValueOnce({
        ...mockEvent,
        title: 'Renamed Event',
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await eventService.updateEvent(
        'e-1',
        { id: 'u-org', role: 'ORGANIZER' },
        { title: 'Renamed Event' }
      );

      expect(eventRepository.update).toHaveBeenCalledWith('e-1', { title: 'Renamed Event' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'EVENT_UPDATED' })
      );
      expect(result.title).toBe('Renamed Event');
    });

    it('should throw ForbiddenError if caller is not the owner or admin', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-1',
        organizerId: 'u-other-org',
        status: EVENT_STATUS.DRAFT,
      });

      await expect(
        eventService.updateEvent('e-1', { id: 'u-attacker', role: 'ORGANIZER' }, { title: 'Hacked' })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw ConflictError when modifying CANCELLED event', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.CANCELLED,
      });

      await expect(
        eventService.updateEvent('e-1', { id: 'u-org', role: 'ORGANIZER' }, { title: 'New Title' })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('publishEvent', () => {
    it('should atomically transition event status from DRAFT to PUBLISHED', async () => {
      const futureDate = new Date(Date.now() + 86400000);
      const mockEvent = {
        id: 'e-draft',
        organizerId: 'u-org',
        status: EVENT_STATUS.DRAFT,
        startAt: futureDate,
        endAt: new Date(Date.now() + 172800000),
      };

      vi.spyOn(eventRepository, 'findById')
        .mockResolvedValueOnce(mockEvent)
        .mockResolvedValueOnce({ ...mockEvent, status: EVENT_STATUS.PUBLISHED });
      vi.spyOn(ticketRepository, 'countByEventId').mockResolvedValueOnce(1);
      vi.spyOn(eventRepository, 'atomicUpdateStatus').mockResolvedValueOnce({ count: 1 });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await eventService.publishEvent('e-draft', { id: 'u-org', role: 'ORGANIZER' });

      expect(eventRepository.atomicUpdateStatus).toHaveBeenCalledWith({
        id: 'e-draft',
        expectedStatus: EVENT_STATUS.DRAFT,
        targetStatus: EVENT_STATUS.PUBLISHED,
      });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'EVENT_PUBLISHED' })
      );
      expect(result.status).toBe(EVENT_STATUS.PUBLISHED);
    });

    it('should reject publishing if startAt is in the past', async () => {
      const pastDate = new Date(Date.now() - 3600000);
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.DRAFT,
        startAt: pastDate,
      });

      await expect(
        eventService.publishEvent('e-1', { id: 'u-org', role: 'ORGANIZER' })
      ).rejects.toThrow(ConflictError);
    });

    it('should throw ConflictError if event is not in DRAFT status', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.PUBLISHED,
        startAt: new Date(Date.now() + 86400000),
      });

      await expect(
        eventService.publishEvent('e-1', { id: 'u-org', role: 'ORGANIZER' })
      ).rejects.toThrow(ConflictError);
    });

    it('should throw ConflictError if event has no ticket types', async () => {
      const futureDate = new Date(Date.now() + 86400000);
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-notiers',
        organizerId: 'u-org',
        status: EVENT_STATUS.DRAFT,
        startAt: futureDate,
        endAt: new Date(Date.now() + 172800000),
      });
      vi.spyOn(ticketRepository, 'countByEventId').mockResolvedValueOnce(0);

      await expect(
        eventService.publishEvent('e-notiers', { id: 'u-org', role: 'ORGANIZER' })
      ).rejects.toThrow('Cannot publish an event without at least one ticket type');
    });
  });

  describe('cancelEvent', () => {
    it('should update status to CANCELLED, execute hook, and record audit', async () => {
      const mockEvent = {
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.PUBLISHED,
        startAt: new Date(),
        endAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(eventRepository, 'update').mockResolvedValueOnce({
        ...mockEvent,
        status: EVENT_STATUS.CANCELLED,
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const subscriberSpy = vi.fn().mockResolvedValueOnce({});
      eventService.registerCancellationSubscriber(subscriberSpy);

      const result = await eventService.cancelEvent(
        'e-1',
        { id: 'u-org', role: 'ORGANIZER' },
        'Adverse weather conditions.'
      );

      expect(subscriberSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          eventId: 'e-1',
          cancellationReason: 'Adverse weather conditions.',
        })
      );
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'EVENT_CANCELLED' }),
        expect.anything()
      );
      expect(result.status).toBe(EVENT_STATUS.CANCELLED);
    });

    it('should reject cancelling an already cancelled event', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.CANCELLED,
      });

      await expect(
        eventService.cancelEvent('e-1', { id: 'u-org', role: 'ORGANIZER' })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('deleteEvent', () => {
    it('should delete a DRAFT event', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.DRAFT,
      });
      vi.spyOn(eventRepository, 'deleteById').mockResolvedValueOnce({ id: 'e-1' });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await eventService.deleteEvent('e-1', { id: 'u-org', role: 'ORGANIZER' });

      expect(eventRepository.deleteById).toHaveBeenCalledWith('e-1');
      expect(result.deleted).toBe(true);
    });

    it('should reject deleting a PUBLISHED event (ConflictError)', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-1',
        organizerId: 'u-org',
        status: EVENT_STATUS.PUBLISHED,
      });

      await expect(
        eventService.deleteEvent('e-1', { id: 'u-org', role: 'ORGANIZER' })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('moderateEvent', () => {
    it('should allow ADMIN to update moderation status and reason', async () => {
      const mockEvent = {
        id: 'e-1',
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(eventRepository, 'update').mockResolvedValueOnce({
        ...mockEvent,
        moderationStatus: MODERATION_STATUS.REMOVED,
        moderationReason: 'Spam event',
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await eventService.moderateEvent(
        'e-1',
        { id: 'admin-1', role: 'ADMIN' },
        { action: MODERATION_ACTIONS.REMOVE, reason: 'Spam event' }
      );

      expect(eventRepository.update).toHaveBeenCalledWith('e-1', {
        moderationStatus: MODERATION_STATUS.REMOVED,
        moderationReason: 'Spam event',
      });
      expect(result.moderationStatus).toBe(MODERATION_STATUS.REMOVED);
    });

    it('should reject non-admin users from moderating events', async () => {
      await expect(
        eventService.moderateEvent(
          'e-1',
          { id: 'u-org', role: 'ORGANIZER' },
          { action: MODERATION_ACTIONS.APPROVE }
        )
      ).rejects.toThrow(ForbiddenError);
    });
  });
});
