import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import * as organizerService from '../src/modules/organizer/service.js';
import * as organizerRepository from '../src/modules/organizer/repository.js';
import { NotFoundError, ForbiddenError } from '../src/utils/errors.js';

describe('Organizer Reports & Dashboard Service', () => {
  const organizerUser = {
    id: '11111111-1111-1111-1111-111111111111',
    role: 'ORGANIZER',
  };
  const adminUser = {
    id: '22222222-2222-2222-2222-222222222222',
    role: 'ADMIN',
  };
  const otherUser = {
    id: '33333333-3333-3333-3333-333333333333',
    role: 'USER',
  };
  const otherOrganizer = {
    id: '44444444-4444-4444-4444-444444444444',
    role: 'ORGANIZER',
  };
  const eventId = '55555555-5555-5555-5555-555555555555';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('formatDecimal', () => {
    it('should format null and undefined as 0.00', () => {
      expect(organizerService.formatDecimal(null)).toBe('0.00');
      expect(organizerService.formatDecimal(undefined)).toBe('0.00');
    });

    it('should format Prisma.Decimal with 2 decimal places', () => {
      const dec = new Prisma.Decimal('125.5');
      expect(organizerService.formatDecimal(dec)).toBe('125.50');
    });

    it('should format numbers and numeric strings to 2 decimal places', () => {
      expect(organizerService.formatDecimal(100)).toBe('100.00');
      expect(organizerService.formatDecimal('45.99')).toBe('45.99');
    });
  });

  describe('sanitizeCsvCell', () => {
    it('should wrap text in double quotes', () => {
      expect(organizerService.sanitizeCsvCell('Tech Conference')).toBe('"Tech Conference"');
    });

    it('should escape internal double quotes by doubling them', () => {
      expect(organizerService.sanitizeCsvCell('John "The Boss" Doe')).toBe('"John ""The Boss"" Doe"');
    });

    it('should neutralize formula injection characters (=, +, -, @)', () => {
      expect(organizerService.sanitizeCsvCell('=SUM(A1:A5)')).toBe("\"'=SUM(A1:A5)\"");
      expect(organizerService.sanitizeCsvCell('+12345')).toBe("\"'+12345\"");
      expect(organizerService.sanitizeCsvCell('-500')).toBe("\"'-500\"");
      expect(organizerService.sanitizeCsvCell('@username')).toBe("\"'@username\"");
    });

    it('should handle empty, null, and undefined values', () => {
      expect(organizerService.sanitizeCsvCell(null)).toBe('""');
      expect(organizerService.sanitizeCsvCell(undefined)).toBe('""');
    });
  });

  describe('getOrganizerDashboard', () => {
    it('should reject non-organizer and non-admin users with ForbiddenError', async () => {
      await expect(organizerService.getOrganizerDashboard(otherUser)).rejects.toThrow(
        ForbiddenError
      );
    });

    it('should return aggregated metrics for an organizer', async () => {
      vi.spyOn(organizerRepository, 'getOrganizerOverview').mockResolvedValueOnce({
        totalEvents: 4,
        upcomingEvents: 2,
        eventsByStatus: [
          { status: 'PUBLISHED', _count: { id: 2 } },
          { status: 'DRAFT', _count: { id: 2 } },
        ],
        ticketsSold: 85,
        successfulPayments: {
          _sum: {
            amount: new Prisma.Decimal('8500.00'),
            platformFee: new Prisma.Decimal('425.00'),
            organizerAmount: new Prisma.Decimal('8075.00'),
          },
          _count: { id: 50 },
        },
        refundedPayments: {
          _sum: {
            amount: new Prisma.Decimal('200.00'),
          },
          _count: { id: 2 },
        },
        refundsCount: 2,
      });

      const res = await organizerService.getOrganizerDashboard(organizerUser);

      expect(res.totalEvents).toBe(4);
      expect(res.upcomingEventsCount).toBe(2);
      expect(res.totalTicketsSold).toBe(85);
      expect(res.financials.grossRevenue).toBe('8500.00');
      expect(res.financials.platformFees).toBe('425.00');
      expect(res.financials.netRevenue).toBe('8075.00');
      expect(res.financials.refundedAmount).toBe('200.00');
      expect(res.financials.successfulPaymentsCount).toBe(50);
      expect(res.eventsByStatus.PUBLISHED).toBe(2);
    });
  });

  describe('getEventSales', () => {
    it('should throw NotFoundError if event does not exist', async () => {
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce(null);

      await expect(
        organizerService.getEventSales(eventId, organizerUser)
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ForbiddenError if user does not own the event', async () => {
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId: organizerUser.id,
      });

      await expect(
        organizerService.getEventSales(eventId, otherOrganizer)
      ).rejects.toThrow(ForbiddenError);
    });

    it('should allow admin to view sales of any event', async () => {
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        title: 'Gala Night',
        organizerId: organizerUser.id,
        status: 'PUBLISHED',
      });
      vi.spyOn(organizerRepository, 'getEventSalesSummary').mockResolvedValueOnce({
        successfulPayments: {
          _sum: {
            amount: new Prisma.Decimal('5000.00'),
            platformFee: new Prisma.Decimal('250.00'),
            organizerAmount: new Prisma.Decimal('4750.00'),
          },
          _count: { id: 25 },
        },
        refundedPayments: {
          _sum: { amount: new Prisma.Decimal('0.00') },
          _count: { id: 0 },
        },
        refundsByStatus: [],
        ticketTiers: [
          {
            id: 'tt-1',
            name: 'VIP',
            price: new Prisma.Decimal('200.00'),
            quantity: 50,
            soldQuantity: 25,
          },
        ],
      });

      const res = await organizerService.getEventSales(eventId, adminUser);

      expect(res.event.title).toBe('Gala Night');
      expect(res.revenue.grossRevenue).toBe('5000.00');
      expect(res.revenue.netRevenue).toBe('4750.00');
      expect(res.ticketTiers[0].remainingQuantity).toBe(25);
    });
  });

  describe('getEventAttendees', () => {
    it('should return paginated attendees with formatted fields', async () => {
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId: organizerUser.id,
      });
      vi.spyOn(organizerRepository, 'getEventAttendees').mockResolvedValueOnce({
        total: 1,
        tickets: [
          {
            id: 'tick-1',
            ticketCode: 'RLY-ABC',
            status: 'VALID',
            checkedInAt: null,
            createdAt: new Date('2026-06-01T10:00:00.000Z'),
            order: {
              id: 'ord-1',
              user: {
                id: 'u-1',
                name: 'Bob Marley',
                username: 'bob',
                email: 'bob@example.com',
              },
              ticketType: {
                id: 'tt-1',
                name: 'General',
                price: new Prisma.Decimal('50.00'),
              },
            },
          },
        ],
      });

      const res = await organizerService.getEventAttendees(eventId, organizerUser, {
        page: 1,
        limit: 20,
      });

      expect(res.attendees).toHaveLength(1);
      expect(res.attendees[0].ticketCode).toBe('RLY-ABC');
      expect(res.attendees[0].checkedIn).toBe(false);
      expect(res.attendees[0].attendee.email).toBe('bob@example.com');
      expect(res.attendees[0].ticketTier.price).toBe('50.00');
      expect(res.meta.total).toBe(1);
    });
  });

  describe('streamAttendeesCsv', () => {
    it('should stream CSV with UTF-8 BOM, headers, and rows', async () => {
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        organizerId: organizerUser.id,
      });

      vi.spyOn(organizerRepository, 'streamEventAttendeesBatch')
        .mockResolvedValueOnce({
          items: [
            {
              id: 'tick-1',
              ticketCode: 'RLY-123',
              status: 'VALID',
              checkedInAt: new Date('2026-06-01T12:00:00.000Z'),
              createdAt: new Date('2026-05-30T10:00:00.000Z'),
              order: {
                id: 'ord-1',
                user: { id: 'u-1', name: 'Carol Danvers', email: 'carol@example.com' },
                ticketType: { id: 'tt-1', name: 'VIP Pass', price: new Prisma.Decimal('150.00') },
              },
            },
          ],
          nextCursor: null,
          hasMore: false,
        });

      const writtenChunks = [];
      const mockRes = {
        setHeader: vi.fn(),
        write: vi.fn((chunk) => writtenChunks.push(chunk)),
        end: vi.fn(),
      };

      await organizerService.streamAttendeesCsv(mockRes, eventId, organizerUser);

      expect(mockRes.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv; charset=utf-8');
      expect(writtenChunks[0]).toBe('\uFEFF'); // UTF-8 BOM
      expect(writtenChunks[1]).toContain('Ticket ID');
      expect(writtenChunks[2]).toContain('RLY-123');
      expect(writtenChunks[2]).toContain('Carol Danvers');
      expect(writtenChunks[2]).toContain('VIP Pass');
      expect(mockRes.end).toHaveBeenCalled();
    });
  });

  describe('getEventAnalytics', () => {
    it('should compute check-in rate and sell-through rate accurately', async () => {
      vi.spyOn(organizerRepository, 'findEventById').mockResolvedValueOnce({
        id: eventId,
        title: 'Expo 2026',
        status: 'PUBLISHED',
        organizerId: organizerUser.id,
      });

      vi.spyOn(organizerRepository, 'getEventAnalyticsData').mockResolvedValueOnce({
        event: { id: eventId, title: 'Expo 2026', status: 'PUBLISHED' },
        checkInStats: {
          totalTickets: 100,
          validTickets: 80,
          checkedInTickets: 40,
          cancelledTickets: 20,
        },
        capacityStats: {
          totalCapacity: 200,
          totalSoldQuantity: 100,
        },
        ordersCountByStatus: [
          { status: 'PAID', _count: { id: 50 } },
        ],
        salesTrend: [
          {
            date: new Date('2026-06-01T00:00:00.000Z'),
            ticketsSold: 30,
            grossRevenue: '3000.00',
            platformFee: '150.00',
            netRevenue: '2850.00',
          },
        ],
      });

      const res = await organizerService.getEventAnalytics(eventId, organizerUser);

      expect(res.checkInStats.checkInRatePercentage).toBe(50); // 40/80 * 100
      expect(res.capacityStats.sellThroughRatePercentage).toBe(50); // 100/200 * 100
      expect(res.ordersSummary.PAID).toBe(50);
      expect(res.dailySales).toHaveLength(1);
      expect(res.dailySales[0].date).toBe('2026-06-01');
      expect(res.dailySales[0].grossRevenue).toBe('3000.00');
    });
  });
});

