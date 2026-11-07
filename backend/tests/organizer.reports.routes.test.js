import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import * as organizerRepository from '../src/modules/organizer/repository.js';
import { Prisma } from '@prisma/client';

describe('Organizer Reports & Dashboard Route Integration Tests', () => {
  const adminId = '11111111-1111-1111-1111-111111111111';
  const organizerId = '22222222-2222-2222-2222-222222222222';
  const otherOrganizerId = '33333333-3333-3333-3333-333333333333';
  const userId = '44444444-4444-4444-4444-444444444444';
  const eventId = '55555555-5555-5555-5555-555555555555';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockAuthAs(user) {
    vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
      data: {
        user: {
          id: user.id,
          email: user.email || `${user.username || 'user'}@example.com`,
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

  describe('GET /api/organizers/dashboard', () => {
    it('should return 401 Unauthorized when unauthenticated', async () => {
      const res = await request(app).get('/api/organizers/dashboard');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 403 Forbidden when called by a standard user', async () => {
      mockAuthAs({ id: userId, name: 'Normal User', role: 'USER' });

      const res = await request(app)
        .get('/api/organizers/dashboard')
        .set('Authorization', 'Bearer dummy-token');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should return 200 with dashboard metrics when called by an organizer', async () => {
      mockAuthAs({ id: organizerId, name: 'Event Organizer', role: 'ORGANIZER' });

      vi.spyOn(organizerRepository, 'getOrganizerOverview').mockResolvedValueOnce({
        totalEvents: 3,
        upcomingEvents: 1,
        eventsByStatus: [{ status: 'PUBLISHED', _count: { id: 1 } }],
        ticketsSold: 120,
        successfulPayments: {
          _sum: {
            amount: new Prisma.Decimal('12000.00'),
            platformFee: new Prisma.Decimal('600.00'),
            organizerAmount: new Prisma.Decimal('11400.00'),
          },
          _count: { id: 60 },
        },
        refundedPayments: {
          _sum: { amount: new Prisma.Decimal('0.00') },
          _count: { id: 0 },
        },
        refundsCount: 0,
      });

      const res = await request(app)
        .get('/api/organizers/dashboard')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalEvents).toBe(3);
      expect(res.body.data.upcomingEventsCount).toBe(1);
      expect(res.body.data.totalTicketsSold).toBe(120);
      expect(res.body.data.financials.grossRevenue).toBe('12000.00');
      expect(res.body.data.financials.netRevenue).toBe('11400.00');
    });

    it('should return 200 when accessed by an administrator', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(organizerRepository, 'getOrganizerOverview').mockResolvedValueOnce({
        totalEvents: 0,
        upcomingEvents: 0,
        eventsByStatus: [],
        ticketsSold: 0,
        successfulPayments: {
          _sum: { amount: null, platformFee: null, organizerAmount: null },
          _count: { id: 0 },
        },
        refundedPayments: {
          _sum: { amount: null },
          _count: { id: 0 },
        },
        refundsCount: 0,
      });

      const res = await request(app)
        .get('/api/organizers/dashboard')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.financials.grossRevenue).toBe('0.00');
    });
  });

  describe('GET /api/events/:id/sales', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get(`/api/events/${eventId}/sales`);
      expect(res.status).toBe(401);
    });

    it('should return 400 when event ID is not a valid UUID', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      const res = await request(app)
        .get('/api/events/invalid-uuid/sales')
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 when date range is invalid (from > to)', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      const res = await request(app)
        .get(`/api/events/${eventId}/sales?from=2026-12-31T00:00:00.000Z&to=2026-01-01T00:00:00.000Z`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 404 if event does not exist', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`/api/events/${eventId}/sales`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return 403 if a different organizer tries to view sales', async () => {
      mockAuthAs({ id: otherOrganizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId: organizerId,
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/sales`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should return 200 with sales report when called by the event owner', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        title: 'Grand Concert',
        status: 'PUBLISHED',
        startAt: new Date('2026-08-01T18:00:00.000Z'),
        endAt: new Date('2026-08-01T23:00:00.000Z'),
        organizerId,
      });

      vi.spyOn(organizerRepository, 'getEventSalesSummary').mockResolvedValueOnce({
        successfulPayments: {
          _sum: {
            amount: new Prisma.Decimal('25000.00'),
            platformFee: new Prisma.Decimal('1250.00'),
            organizerAmount: new Prisma.Decimal('23750.00'),
          },
          _count: { id: 100 },
        },
        refundedPayments: {
          _sum: { amount: new Prisma.Decimal('500.00') },
          _count: { id: 2 },
        },
        refundsByStatus: [
          { status: 'PROCESSED', _count: { id: 2 }, _sum: { amount: new Prisma.Decimal('500.00') } },
        ],
        ticketTiers: [
          {
            id: 'tt-1',
            name: 'Regular',
            price: new Prisma.Decimal('250.00'),
            quantity: 200,
            soldQuantity: 100,
          },
        ],
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/sales`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event.title).toBe('Grand Concert');
      expect(res.body.data.revenue.grossRevenue).toBe('25000.00');
      expect(res.body.data.revenue.platformFees).toBe('1250.00');
      expect(res.body.data.revenue.netRevenue).toBe('23750.00');
      expect(res.body.data.revenue.refundedAmount).toBe('500.00');
      expect(res.body.data.ticketTiers[0].remainingQuantity).toBe(100);
      expect(res.body.data.refunds.totalCount).toBe(2);
    });
  });

  describe('GET /api/events/:id/attendees', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get(`/api/events/${eventId}/attendees`);
      expect(res.status).toBe(401);
    });

    it('should return 403 when user does not own event', async () => {
      mockAuthAs({ id: otherOrganizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/attendees`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(403);
    });

    it('should return 200 with paginated attendees when requested by owner', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
      });

      vi.spyOn(organizerRepository, 'getEventAttendees').mockResolvedValueOnce({
        total: 1,
        tickets: [
          {
            id: 'tick-uuid-1',
            ticketCode: 'RLY-XYZ',
            status: 'VALID',
            checkedInAt: null,
            createdAt: new Date('2026-06-01T10:00:00.000Z'),
            order: {
              id: 'ord-uuid-1',
              createdAt: new Date('2026-06-01T10:00:00.000Z'),
              user: {
                id: 'user-uuid-1',
                name: 'Jane Doe',
                username: 'janedoe',
                email: 'jane@example.com',
              },
              ticketType: {
                id: 'tt-uuid-1',
                name: 'Standard Ticket',
                price: new Prisma.Decimal('100.00'),
              },
            },
          },
        ],
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/attendees?page=1&limit=20&search=Jane`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].ticketCode).toBe('RLY-XYZ');
      expect(res.body.data[0].attendee.name).toBe('Jane Doe');
      expect(res.body.data[0].attendee.email).toBe('jane@example.com');
      expect(res.body.meta.page).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/events/:id/attendees/export', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get(`/api/events/${eventId}/attendees/export`);
      expect(res.status).toBe(401);
    });

    it('should return 403 when caller is not the organizer owner', async () => {
      mockAuthAs({ id: otherOrganizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/attendees/export`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(403);
    });

    it('should stream CSV with attachment headers, UTF-8 BOM, and formula neutralization', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
      });

      vi.spyOn(organizerRepository, 'streamEventAttendeesBatch').mockResolvedValueOnce({
        items: [
          {
            id: 't-1',
            ticketCode: 'RLY-FORMULA',
            status: 'VALID',
            checkedInAt: null,
            createdAt: new Date('2026-06-01T10:00:00.000Z'),
            order: {
              id: 'ord-1',
              user: {
                id: 'u-1',
                name: '=1+1', // Test formula injection neutralization
                email: 'test@example.com',
              },
              ticketType: {
                id: 'tt-1',
                name: 'VIP',
                price: new Prisma.Decimal('150.00'),
              },
            },
          },
        ],
        nextCursor: null,
        hasMore: false,
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/attendees/export`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="attendees-');
      expect(res.text.startsWith('\uFEFF')).toBe(true);
      expect(res.text).toContain('"Ticket ID","Ticket Code"');
      expect(res.text).toContain('RLY-FORMULA');
      // Verify formula injection protection: cell value starts with '=
      expect(res.text).toContain("\"'=1+1\"");
    });
  });

  describe('GET /api/events/:id/analytics', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get(`/api/events/${eventId}/analytics`);
      expect(res.status).toBe(401);
    });

    it('should return 403 when not the owner or admin', async () => {
      mockAuthAs({ id: otherOrganizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId,
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/analytics`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(403);
    });

    it('should return 200 with analytics rates and daily sales buckets', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        title: 'Festival 2026',
        status: 'PUBLISHED',
        organizerId,
      });

      vi.spyOn(organizerRepository, 'getEventAnalyticsData').mockResolvedValueOnce({
        event: { id: eventId, title: 'Festival 2026', status: 'PUBLISHED' },
        checkInStats: {
          totalTickets: 200,
          validTickets: 180,
          checkedInTickets: 90,
          cancelledTickets: 20,
        },
        capacityStats: {
          totalCapacity: 300,
          totalSoldQuantity: 180,
        },
        ordersCountByStatus: [
          { status: 'PAID', _count: { id: 90 } },
          { status: 'CANCELLED', _count: { id: 10 } },
        ],
        salesTrend: [
          {
            date: new Date('2026-07-01T00:00:00.000Z'),
            ticketsSold: 45,
            grossRevenue: '4500.00',
            platformFee: '225.00',
            netRevenue: '4275.00',
          },
        ],
      });

      const res = await request(app)
        .get(`/api/events/${eventId}/analytics`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.checkInStats.checkInRatePercentage).toBe(50); // 90 / 180 * 100
      expect(res.body.data.capacityStats.sellThroughRatePercentage).toBe(60); // 180 / 300 * 100
      expect(res.body.data.ordersSummary.PAID).toBe(90);
      expect(res.body.data.dailySales).toHaveLength(1);
      expect(res.body.data.dailySales[0].grossRevenue).toBe('4500.00');
    });
  });
});
