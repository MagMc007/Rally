import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as eventRepository from '../src/modules/events/repository.js';
import { prisma } from '../src/database/client.js';

describe('Events Repository', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('findById', () => {
    it('should query event.findUnique with id and organizer select', async () => {
      const mockEvent = {
        id: 'e-1',
        title: 'Rally Launch Summit',
        organizerId: 'u-1',
        organizer: { id: 'u-1', name: 'Organizer One', username: 'org1' },
      };

      vi.spyOn(prisma.event, 'findUnique').mockResolvedValueOnce(mockEvent);

      const result = await eventRepository.findById('e-1');

      expect(prisma.event.findUnique).toHaveBeenCalledWith({
        where: { id: 'e-1' },
        include: {
          organizer: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
          ticketTypes: {
            select: {
              id: true,
              name: true,
              price: true,
              quantity: true,
              soldQuantity: true,
            },
            orderBy: {
              createdAt: 'asc',
            },
          },
        },
      });
      expect(result).toEqual(mockEvent);
    });
  });

  describe('create', () => {
    it('should create an event with correct data types and default DRAFT status', async () => {
      const eventData = {
        organizerId: 'u-1',
        title: 'New Event',
        description: 'Description',
        category: 'TECHNOLOGY',
        venue: 'Hall A',
        city: 'Addis Ababa',
        policies: 'Entry rules',
        latitude: 9.01,
        longitude: 38.75,
        startAt: '2026-11-01T10:00:00.000Z',
        endAt: '2026-11-01T18:00:00.000Z',
      };

      const mockCreated = { id: 'e-created', ...eventData, status: 'DRAFT' };
      vi.spyOn(prisma.event, 'create').mockResolvedValueOnce(mockCreated);

      const result = await eventRepository.create(eventData);

      expect(prisma.event.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organizerId: 'u-1',
          title: 'New Event',
          category: 'TECHNOLOGY',
          venue: 'Hall A',
          city: 'Addis Ababa',
          status: 'DRAFT',
          moderationStatus: 'APPROVED',
          startAt: expect.any(Date),
          endAt: expect.any(Date),
        }),
        include: expect.any(Object),
      });
      expect(result).toEqual(mockCreated);
    });
  });

  describe('update', () => {
    it('should update event fields and format date/decimal properties', async () => {
      const updateData = {
        title: 'Updated Event Title',
        latitude: 10.5,
        startAt: '2026-11-02T10:00:00.000Z',
      };

      const mockUpdated = { id: 'e-1', ...updateData };
      vi.spyOn(prisma.event, 'update').mockResolvedValueOnce(mockUpdated);

      const result = await eventRepository.update('e-1', updateData);

      expect(prisma.event.update).toHaveBeenCalledWith({
        where: { id: 'e-1' },
        data: expect.objectContaining({
          title: 'Updated Event Title',
          startAt: expect.any(Date),
        }),
        include: expect.any(Object),
      });
      expect(result).toEqual(mockUpdated);
    });
  });

  describe('atomicUpdateStatus', () => {
    it('should run updateMany matching expectedStatus and returning count', async () => {
      vi.spyOn(prisma.event, 'updateMany').mockResolvedValueOnce({ count: 1 });

      const result = await eventRepository.atomicUpdateStatus({
        id: 'e-1',
        expectedStatus: 'DRAFT',
        targetStatus: 'PUBLISHED',
      });

      expect(prisma.event.updateMany).toHaveBeenCalledWith({
        where: { id: 'e-1', status: 'DRAFT' },
        data: { status: 'PUBLISHED' },
      });
      expect(result).toEqual({ count: 1 });
    });
  });

  describe('deleteById', () => {
    it('should delete event by primary key ID', async () => {
      vi.spyOn(prisma.event, 'delete').mockResolvedValueOnce({ id: 'e-1' });

      const result = await eventRepository.deleteById('e-1');

      expect(prisma.event.delete).toHaveBeenCalledWith({
        where: { id: 'e-1' },
      });
      expect(result).toEqual({ id: 'e-1' });
    });
  });

  describe('listPublic', () => {
    it('should query published/closed/completed events excluding REMOVED moderation status', async () => {
      const mockEvents = [{ id: 'e-1', title: 'Public Event' }];
      vi.spyOn(prisma.event, 'findMany').mockResolvedValueOnce(mockEvents);
      vi.spyOn(prisma.event, 'count').mockResolvedValueOnce(1);

      const result = await eventRepository.listPublic({
        category: 'MUSIC',
        city: 'Addis',
        venue: 'Millennium',
        limit: 10,
        offset: 0,
      });

      expect(prisma.event.findMany).toHaveBeenCalledWith({
        where: {
          moderationStatus: { not: 'REMOVED' },
          status: { in: ['PUBLISHED', 'CLOSED', 'COMPLETED'] },
          category: 'MUSIC',
          city: {
            contains: 'Addis',
            mode: 'insensitive',
          },
          venue: {
            contains: 'Millennium',
            mode: 'insensitive',
          },
        },
        take: 10,
        skip: 0,
        orderBy: { startAt: 'asc' },
        include: expect.any(Object),
      });
      expect(result).toEqual({ events: mockEvents, total: 1 });
    });

    it('should handle full-text search when query string is provided', async () => {
      const mockRawResults = [{ id: 'e-matched-1', rank: 0.8 }];
      vi.spyOn(prisma, '$queryRaw').mockResolvedValueOnce(mockRawResults);
      vi.spyOn(prisma.event, 'findMany').mockResolvedValueOnce([{ id: 'e-matched-1' }]);
      vi.spyOn(prisma.event, 'count').mockResolvedValueOnce(1);

      const result = await eventRepository.listPublic({
        search: 'Tech Summit',
        limit: 10,
        offset: 0,
      });

      expect(prisma.$queryRaw).toHaveBeenCalled();
      expect(prisma.event.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: { in: ['e-matched-1'] },
        }),
        take: 10,
        skip: 0,
        orderBy: { startAt: 'asc' },
        include: expect.any(Object),
      });
      expect(result.total).toBe(1);
    });

    it('should return empty results if full-text search returns no IDs', async () => {
      vi.spyOn(prisma, '$queryRaw').mockResolvedValueOnce([]);
      const findManySpy = vi.spyOn(prisma.event, 'findMany');

      const result = await eventRepository.listPublic({ search: 'NonExistentWord123' });

      expect(result).toEqual({ events: [], total: 0 });
      expect(findManySpy).not.toHaveBeenCalled();
    });
  });

  describe('listOrganizerEvents', () => {
    it('should list events filtered by organizerId and status', async () => {
      const mockList = [{ id: 'e-org-1', organizerId: 'u-org' }];
      vi.spyOn(prisma.event, 'findMany').mockResolvedValueOnce(mockList);
      vi.spyOn(prisma.event, 'count').mockResolvedValueOnce(1);

      const result = await eventRepository.listOrganizerEvents({
        organizerId: 'u-org',
        status: 'DRAFT',
        limit: 20,
        offset: 0,
      });

      expect(prisma.event.findMany).toHaveBeenCalledWith({
        where: { organizerId: 'u-org', status: 'DRAFT' },
        take: 20,
        skip: 0,
        orderBy: { createdAt: 'desc' },
        include: expect.any(Object),
      });
      expect(result).toEqual({ events: mockList, total: 1 });
    });
  });

  describe('listForModeration', () => {
    it('should list flagged and removed events by default', async () => {
      const mockList = [{ id: 'e-flagged-1', moderationStatus: 'FLAGGED' }];
      vi.spyOn(prisma.event, 'findMany').mockResolvedValueOnce(mockList);
      vi.spyOn(prisma.event, 'count').mockResolvedValueOnce(1);

      const result = await eventRepository.listForModeration({ limit: 10, offset: 0 });

      expect(prisma.event.findMany).toHaveBeenCalledWith({
        where: { moderationStatus: { in: ['FLAGGED', 'REMOVED'] } },
        take: 10,
        skip: 0,
        orderBy: { updatedAt: 'desc' },
        include: expect.any(Object),
      });
      expect(result).toEqual({ events: mockList, total: 1 });
    });
  });

  describe('batchCompletePastEvents', () => {
    it('should update published events past cutoff to COMPLETED', async () => {
      vi.spyOn(prisma.event, 'updateMany').mockResolvedValueOnce({ count: 5 });

      const cutoff = new Date();
      const result = await eventRepository.batchCompletePastEvents(cutoff);

      expect(prisma.event.updateMany).toHaveBeenCalledWith({
        where: {
          status: 'PUBLISHED',
          endAt: { lt: cutoff },
        },
        data: {
          status: 'COMPLETED',
        },
      });
      expect(result).toEqual({ count: 5 });
    });
  });
});
