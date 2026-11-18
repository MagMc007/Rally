import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as eventRepository from '../src/modules/events/repository.js';
import * as ticketRepository from '../src/modules/tickets/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import { notify } from '../src/modules/notifications/service.js';
import {
  EVENT_STATUS,
  MODERATION_STATUS,
  MODERATION_ACTIONS,
  EVENT_CATEGORIES,
} from '../src/modules/events/constants.js';

describe('Events Routes Integration Tests', () => {
  const adminId = '11111111-1111-1111-1111-111111111111';
  const organizerId = '22222222-2222-2222-2222-222222222222';
  const otherOrganizerId = '33333333-3333-3333-3333-333333333333';
  const regularUserId = '44444444-4444-4444-4444-444444444444';
  const eventId = '55555555-5555-5555-5555-555555555555';

  const adminUser = {
    id: adminId,
    name: 'Admin User',
    username: 'admin',
    role: 'ADMIN',
    email: 'admin@rally.events',
  };

  const organizerUser = {
    id: organizerId,
    name: 'Main Organizer',
    username: 'main_org',
    role: 'ORGANIZER',
    email: 'organizer@rally.events',
  };

  const otherOrganizerUser = {
    id: otherOrganizerId,
    name: 'Other Organizer',
    username: 'other_org',
    role: 'ORGANIZER',
    email: 'other_org@rally.events',
  };

  const regularUser = {
    id: regularUserId,
    name: 'Regular Attendee',
    username: 'attendee',
    role: 'USER',
    email: 'user@rally.events',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockAuthAs(user) {
    vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
      data: {
        user: {
          id: user.id,
          email: user.email,
          user_metadata: { full_name: user.name },
        },
      },
      error: null,
    });

    vi.spyOn(usersRepository, 'findById').mockImplementation(async (id) => {
      if (id === user.id) return user;
      return null;
    });
    vi.spyOn(usersRepoModule, 'findById').mockImplementation(async (id) => {
      if (id === user.id) return user;
      return null;
    });
  }

  describe('GET /api/events', () => {
    it('should return 200 and list of public events without authentication', async () => {
      const mockEvents = [
        {
          id: eventId,
          organizerId,
          title: 'Addis Music Expo',
          status: EVENT_STATUS.PUBLISHED,
          moderationStatus: MODERATION_STATUS.APPROVED,
          startAt: new Date(Date.now() + 86400000),
          endAt: new Date(Date.now() + 172800000),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.spyOn(eventRepository, 'listPublic').mockResolvedValueOnce({
        events: mockEvents,
        total: 1,
      });

      const res = await request(app).get('/api/events?page=1&limit=10');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta).toEqual(
        expect.objectContaining({ page: 1, limit: 10, total: 1 })
      );
    });

    it('should return 200 with organizer events when ?mine=true is passed with auth', async () => {
      mockAuthAs(organizerUser);

      const mockEvents = [
        {
          id: eventId,
          organizerId,
          title: 'Organizer Draft Event',
          status: EVENT_STATUS.DRAFT,
          moderationStatus: MODERATION_STATUS.APPROVED,
          startAt: new Date(Date.now() + 86400000),
          endAt: new Date(Date.now() + 172800000),
          createdAt: new Date(),
          updatedAt: new Date(),
          ticketTypes: [
            { id: 'tt-1', name: 'Standard', price: 100, quantity: 50, soldQuantity: 10 },
          ],
        },
      ];

      vi.spyOn(eventRepository, 'listOrganizerEvents').mockResolvedValueOnce({
        events: mockEvents,
        total: 1,
      });

      const res = await request(app)
        .get('/api/events?mine=true')
        .set('Authorization', 'Bearer valid-org-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data[0].id).toBe(eventId);
      expect(res.body.data[0].hasSales).toBe(true);
      expect(res.body.data[0].totalSold).toBe(10);
      expect(res.body.data[0].totalCapacity).toBe(50);
      expect(res.body.data[0].grossRevenue).toBe('1000.00');
      expect(res.body.data[0].ticketTypes[0]).toMatchObject({
        id: 'tt-1',
        name: 'Standard',
        price: '100.00',
        quantity: 50,
        soldQuantity: 10,
        available: 40,
      });
    });

    it('should support case-insensitive status filtering for organizer events (?mine=true&status=draft)', async () => {
      mockAuthAs(organizerUser);

      vi.spyOn(eventRepository, 'listOrganizerEvents').mockResolvedValueOnce({
        events: [],
        total: 0,
      });

      const res = await request(app)
        .get('/api/events?mine=true&status=draft')
        .set('Authorization', 'Bearer valid-org-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(eventRepository.listOrganizerEvents).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'DRAFT' })
      );
    });

    it('should return 401 when ?mine=true is queried without a valid token', async () => {
      const res = await request(app).get('/api/events?mine=true');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('POST /api/events', () => {
    const validBody = {
      title: 'Global Tech Con 2026',
      description: 'The premier software conference in Africa.',
      bannerUrl: 'https://example.com/banner.jpg',
      category: EVENT_CATEGORIES.TECHNOLOGY,
      venue: 'Millennium Hall',
      city: 'Addis Ababa',
      policies: 'No outside food or drinks.',
      latitude: 9.0054,
      longitude: 38.7891,
      startAt: new Date(Date.now() + 86400000).toISOString(),
      endAt: new Date(Date.now() + 172800000).toISOString(),
    };

    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).post('/api/events').send(validBody);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 403 if authenticated user has regular USER role', async () => {
      mockAuthAs(regularUser);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', 'Bearer user-token')
        .send(validBody);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should return 201 and create event when caller has ORGANIZER role', async () => {
      mockAuthAs(organizerUser);

      const mockCreated = {
        id: eventId,
        organizerId,
        ...validBody,
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(validBody.startAt),
        endAt: new Date(validBody.endAt),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'create').mockResolvedValueOnce(mockCreated);
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});
      vi.spyOn(notify, 'eventCreated').mockResolvedValueOnce({ enqueued: true });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', 'Bearer org-token')
        .send(validBody);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(eventId);
      expect(res.body.data.status).toBe(EVENT_STATUS.DRAFT);
    });
  });

  describe('GET /api/events/moderation (Route Ordering G8)', () => {
    it('should resolve static /moderation route without mistaking it for an :id param', async () => {
      mockAuthAs(adminUser);

      vi.spyOn(eventRepository, 'listForModeration').mockResolvedValueOnce({
        events: [],
        total: 0,
      });

      const res = await request(app)
        .get('/api/events/moderation')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(eventRepository.listForModeration).toHaveBeenCalled();
    });

    it('should return 403 when non-admin accesses /moderation', async () => {
      mockAuthAs(organizerUser);

      const res = await request(app)
        .get('/api/events/moderation')
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/events/:id', () => {
    it('should return 200 for public published event', async () => {
      const mockEvent = {
        id: eventId,
        organizerId,
        title: 'Public Event',
        status: EVENT_STATUS.PUBLISHED,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);

      const res = await request(app).get(`/api/events/${eventId}`);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(eventId);
    });

    it('should return 404 for DRAFT event requested by anonymous caller', async () => {
      const draftEvent = {
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(draftEvent);

      const res = await request(app).get(`/api/events/${eventId}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 200 for DRAFT event requested by the event owner', async () => {
      mockAuthAs(organizerUser);

      const draftEvent = {
        id: eventId,
        organizerId,
        title: 'Draft Details',
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(draftEvent);

      const res = await request(app)
        .get(`/api/events/${eventId}`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(eventId);
    });
  });

  describe('PATCH /api/events/:id', () => {
    it('should return 403 if caller does not own the event', async () => {
      mockAuthAs(otherOrganizerUser);

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
      });

      const res = await request(app)
        .patch(`/api/events/${eventId}`)
        .set('Authorization', 'Bearer other-org-token')
        .send({ title: 'Unauthorized Modification' });

      expect(res.status).toBe(403);
    });

    it('should return 200 and update event when owner requests', async () => {
      mockAuthAs(organizerUser);

      const mockExisting = {
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
        startAt: new Date('2026-11-01T10:00:00Z'),
        endAt: new Date('2026-11-01T18:00:00Z'),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(eventRepository, 'update').mockResolvedValueOnce({
        ...mockExisting,
        title: 'Updated Title',
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .patch(`/api/events/${eventId}`)
        .set('Authorization', 'Bearer org-token')
        .send({ title: 'Updated Title' });

      expect(res.status).toBe(200);
      expect(res.body.data.title).toBe('Updated Title');
    });
  });

  describe('POST /api/events/:id/publish', () => {
    it('should atomically publish a draft event', async () => {
      mockAuthAs(organizerUser);

      const futureDate = new Date(Date.now() + 86400000);
      const mockDraft = {
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
        startAt: futureDate,
        endAt: new Date(Date.now() + 172800000),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById')
        .mockResolvedValueOnce(mockDraft)
        .mockResolvedValueOnce({ ...mockDraft, status: EVENT_STATUS.PUBLISHED });
      vi.spyOn(ticketRepository, 'countByEventId').mockResolvedValueOnce(1);
      vi.spyOn(eventRepository, 'atomicUpdateStatus').mockResolvedValueOnce({ count: 1 });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .post(`/api/events/${eventId}/publish`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(EVENT_STATUS.PUBLISHED);
    });

    it('should return 409 Conflict if attempting to publish without any ticket types', async () => {
      mockAuthAs(organizerUser);

      const futureDate = new Date(Date.now() + 86400000);
      const mockDraft = {
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
        startAt: futureDate,
        endAt: new Date(Date.now() + 172800000),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockDraft);
      vi.spyOn(ticketRepository, 'countByEventId').mockResolvedValueOnce(0);

      const res = await request(app)
        .post(`/api/events/${eventId}/publish`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain('at least one ticket type');
    });
  });

  describe('POST /api/events/:id/cancel', () => {
    it('should cancel event and return 200', async () => {
      mockAuthAs(organizerUser);

      const mockEvent = {
        id: eventId,
        organizerId,
        status: EVENT_STATUS.PUBLISHED,
        startAt: new Date(),
        endAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(eventRepository, 'update').mockResolvedValueOnce({
        ...mockEvent,
        status: EVENT_STATUS.CANCELLED,
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .post(`/api/events/${eventId}/cancel`)
        .set('Authorization', 'Bearer org-token')
        .send({ cancellationReason: 'Unforeseen circumstances' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(EVENT_STATUS.CANCELLED);
    }, 15000);
  });

  describe('DELETE /api/events/:id', () => {
    it('should delete a draft event', async () => {
      mockAuthAs(organizerUser);

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
      });
      vi.spyOn(eventRepository, 'deleteById').mockResolvedValueOnce({ id: eventId });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(200);
      expect(res.body.data.deleted).toBe(true);
    });

    it('should return 409 Conflict if attempting to delete a PUBLISHED event', async () => {
      mockAuthAs(organizerUser);

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
        status: EVENT_STATUS.PUBLISHED,
      });

      const res = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });
  });

  describe('POST /api/events/:id/moderate', () => {
    it('should allow ADMIN to moderate event with REMOVE action and reason', async () => {
      mockAuthAs(adminUser);

      const mockEvent = {
        id: eventId,
        moderationStatus: MODERATION_STATUS.APPROVED,
        startAt: new Date(),
        endAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(eventRepository, 'update').mockResolvedValueOnce({
        ...mockEvent,
        moderationStatus: MODERATION_STATUS.REMOVED,
        moderationReason: 'Inappropriate content',
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .post(`/api/events/${eventId}/moderate`)
        .set('Authorization', 'Bearer admin-token')
        .send({
          action: MODERATION_ACTIONS.REMOVE,
          reason: 'Inappropriate content',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.moderationStatus).toBe(MODERATION_STATUS.REMOVED);
    });
  });
});
