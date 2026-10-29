import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as eventRepository from '../src/modules/events/repository.js';
import * as ticketRepository from '../src/modules/tickets/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import { EVENT_STATUS, MODERATION_STATUS } from '../src/modules/events/constants.js';

describe('Ticket Types Routes Integration Tests', () => {
  const adminId = '11111111-1111-1111-1111-111111111111';
  const organizerId = '22222222-2222-2222-2222-222222222222';
  const otherOrganizerId = '33333333-3333-3333-3333-333333333333';
  const regularUserId = '44444444-4444-4444-4444-444444444444';
  const eventId = '55555555-5555-5555-5555-555555555555';
  const ticketTypeId = '66666666-6666-6666-6666-666666666666';

  const adminUser = {
    id: adminId,
    name: 'Admin User',
    username: 'admin',
    role: 'ADMIN',
    email: 'admin@rally.events',
  };

  const organizerUser = {
    id: organizerId,
    name: 'Event Organizer',
    username: 'event_org',
    role: 'ORGANIZER',
    email: 'org@rally.events',
  };

  const otherOrganizerUser = {
    id: otherOrganizerId,
    name: 'Other Organizer',
    username: 'other_org',
    role: 'ORGANIZER',
    email: 'other@rally.events',
  };

  const regularUser = {
    id: regularUserId,
    name: 'Regular User',
    username: 'regular_user',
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

  describe('POST /api/events/:eventId/ticket-types', () => {
    const validPayload = {
      name: 'Early Bird Tier',
      description: 'Limited early access',
      price: 150.0,
      quantity: 100,
      purchaseLimit: 4,
    };

    it('should return 401 if unauthenticated', async () => {
      const res = await request(app)
        .post(`/api/events/${eventId}/ticket-types`)
        .send(validPayload);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 403 if user does not have ORGANIZER role', async () => {
      mockAuthAs(regularUser);

      const res = await request(app)
        .post(`/api/events/${eventId}/ticket-types`)
        .set('Authorization', 'Bearer valid-user-token')
        .send(validPayload);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should return 403 if organizer does not own the event', async () => {
      mockAuthAs(otherOrganizerUser);
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId: organizerId,
        status: EVENT_STATUS.DRAFT,
      });

      const res = await request(app)
        .post(`/api/events/${eventId}/ticket-types`)
        .set('Authorization', 'Bearer valid-other-org-token')
        .send(validPayload);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if validation fails', async () => {
      mockAuthAs(organizerUser);

      const res = await request(app)
        .post(`/api/events/${eventId}/ticket-types`)
        .set('Authorization', 'Bearer valid-org-token')
        .send({ ...validPayload, price: -20 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 201 and create ticket type when requested by event owner', async () => {
      mockAuthAs(organizerUser);
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId: organizerId,
        status: EVENT_STATUS.DRAFT,
      });
      vi.spyOn(ticketRepository, 'create').mockResolvedValueOnce({
        id: ticketTypeId,
        eventId,
        ...validPayload,
        price: new Prisma.Decimal(150),
        soldQuantity: 0,
        createdAt: new Date('2026-11-01T10:00:00Z'),
        updatedAt: new Date('2026-11-01T10:00:00Z'),
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .post(`/api/events/${eventId}/ticket-types`)
        .set('Authorization', 'Bearer valid-org-token')
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: ticketTypeId,
        eventId,
        name: 'Early Bird Tier',
        price: '150.00',
        quantity: 100,
        available: 100,
      });
    });
  });

  describe('GET /api/events/:eventId/ticket-types', () => {
    it('should return 200 and list tiers for published event to public callers', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
        status: EVENT_STATUS.PUBLISHED,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });
      vi.spyOn(ticketRepository, 'findManyByEventId').mockResolvedValueOnce([
        {
          id: ticketTypeId,
          eventId,
          name: 'General Admission',
          description: null,
          price: new Prisma.Decimal(75),
          quantity: 200,
          soldQuantity: 50,
          purchaseLimit: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const res = await request(app).get(`/api/events/${eventId}/ticket-types`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({
        name: 'General Admission',
        price: '75.00',
        available: 150,
      });
    });

    it('should return 404 for unauthenticated callers when event is in DRAFT status', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      const res = await request(app).get(`/api/events/${eventId}/ticket-types`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return 200 when draft event owner lists ticket types', async () => {
      mockAuthAs(organizerUser);
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });
      vi.spyOn(ticketRepository, 'findManyByEventId').mockResolvedValueOnce([]);

      const res = await request(app)
        .get(`/api/events/${eventId}/ticket-types`)
        .set('Authorization', 'Bearer valid-org-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
    });
  });

  describe('PATCH /api/ticket-types/:id', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app)
        .patch(`/api/ticket-types/${ticketTypeId}`)
        .send({ price: 120 });

      expect(res.status).toBe(401);
    });

    it('should return 200 and update ticket tier when requested by owner', async () => {
      mockAuthAs(organizerUser);
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce({
        id: ticketTypeId,
        eventId,
        name: 'Old Name',
        price: new Prisma.Decimal(100),
        quantity: 100,
        soldQuantity: 10,
        purchaseLimit: 2,
        event: {
          id: eventId,
          organizerId,
          status: EVENT_STATUS.PUBLISHED,
        },
      });
      vi.spyOn(ticketRepository, 'update').mockResolvedValueOnce({
        id: ticketTypeId,
        eventId,
        name: 'Updated Name',
        price: new Prisma.Decimal(120),
        quantity: 100,
        soldQuantity: 10,
        purchaseLimit: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .patch(`/api/ticket-types/${ticketTypeId}`)
        .set('Authorization', 'Bearer valid-org-token')
        .send({ name: 'Updated Name', price: 120 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        name: 'Updated Name',
        price: '120.00',
        available: 90,
      });
    });
  });

  describe('DELETE /api/ticket-types/:id', () => {
    it('should return 409 if ticket tier has sold tickets', async () => {
      mockAuthAs(organizerUser);
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce({
        id: ticketTypeId,
        eventId,
        name: 'Sold Tier',
        soldQuantity: 5,
        event: {
          id: eventId,
          organizerId,
          status: EVENT_STATUS.DRAFT,
        },
      });

      const res = await request(app)
        .delete(`/api/ticket-types/${ticketTypeId}`)
        .set('Authorization', 'Bearer valid-org-token');

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain('existing sales or holds');
    });

    it('should return 200 and delete unsold ticket tier', async () => {
      mockAuthAs(organizerUser);
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce({
        id: ticketTypeId,
        eventId,
        name: 'Unsold Tier',
        soldQuantity: 0,
        event: {
          id: eventId,
          organizerId,
          status: EVENT_STATUS.DRAFT,
        },
      });
      vi.spyOn(ticketRepository, 'deleteById').mockResolvedValueOnce({ id: ticketTypeId });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const res = await request(app)
        .delete(`/api/ticket-types/${ticketTypeId}`)
        .set('Authorization', 'Bearer valid-org-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toContain('deleted successfully');
    });
  });
});
