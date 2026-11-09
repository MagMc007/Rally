import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as organizerRepository from '../src/modules/organizer/repository.js';
import { prisma } from '../src/database/client.js';

describe('Organizer Verification Repository', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('findByUserId', () => {
    it('should query organizerVerification.findUnique with userId and reviewer select', async () => {
      const mockVerification = {
        id: 'v-1',
        userId: 'u-1',
        businessName: 'Acme Events',
        status: 'PENDING',
      };

      vi.spyOn(prisma.organizerVerification, 'findUnique').mockResolvedValueOnce(mockVerification);

      const result = await organizerRepository.findByUserId('u-1');

      expect(prisma.organizerVerification.findUnique).toHaveBeenCalledWith({
        where: { userId: 'u-1' },
        include: {
          reviewer: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      });
      expect(result).toEqual(mockVerification);
    });

    it('should support passing a custom transaction client', async () => {
      const mockTx = {
        organizerVerification: {
          findUnique: vi.fn().mockResolvedValueOnce({ id: 'v-1' }),
        },
      };

      const result = await organizerRepository.findByUserId('u-1', mockTx);

      expect(mockTx.organizerVerification.findUnique).toHaveBeenCalledWith({
        where: { userId: 'u-1' },
        include: expect.any(Object),
      });
      expect(result).toEqual({ id: 'v-1' });
    });
  });

  describe('findById', () => {
    it('should query organizerVerification.findUnique with id and relations', async () => {
      const mockRecord = {
        id: 'v-123',
        userId: 'u-123',
        businessName: 'Global Summit',
      };

      vi.spyOn(prisma.organizerVerification, 'findUnique').mockResolvedValueOnce(mockRecord);

      const result = await organizerRepository.findById('v-123');

      expect(prisma.organizerVerification.findUnique).toHaveBeenCalledWith({
        where: { id: 'v-123' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              role: true,
              createdAt: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      });
      expect(result).toEqual(mockRecord);
    });
  });

  describe('create', () => {
    it('should create an application record with default PENDING status', async () => {
      const createData = {
        userId: 'u-1',
        applicantEmail: 'test@example.com',
        businessName: 'Festival Productions',
        phone: '+251911223344',
        description: 'Music event organizers',
        documentUrl: 'https://example.com/license.pdf',
      };

      const mockCreated = { id: 'v-new', ...createData, status: 'PENDING' };
      vi.spyOn(prisma.organizerVerification, 'create').mockResolvedValueOnce(mockCreated);

      const result = await organizerRepository.create(createData);

      expect(prisma.organizerVerification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'u-1',
          applicantEmail: 'test@example.com',
          businessName: 'Festival Productions',
          phone: '+251911223344',
          description: 'Music event organizers',
          documentUrl: 'https://example.com/license.pdf',
          status: 'PENDING',
          submittedAt: expect.any(Date),
        }),
      });
      expect(result).toEqual(mockCreated);
    });
  });

  describe('updateByUserId', () => {
    it('should update verification fields for a given user ID', async () => {
      const updateData = {
        status: 'PENDING',
        businessName: 'Updated Name',
        rejectionReason: null,
      };

      const mockUpdated = { id: 'v-1', ...updateData };
      vi.spyOn(prisma.organizerVerification, 'update').mockResolvedValueOnce(mockUpdated);

      const result = await organizerRepository.updateByUserId('u-1', updateData);

      expect(prisma.organizerVerification.update).toHaveBeenCalledWith({
        where: { userId: 'u-1' },
        data: updateData,
      });
      expect(result).toEqual(mockUpdated);
    });
  });

  describe('list', () => {
    it('should list applications with pagination and status filter', async () => {
      const mockList = [{ id: 'v-1', status: 'PENDING' }];
      vi.spyOn(prisma.organizerVerification, 'findMany').mockResolvedValueOnce(mockList);
      vi.spyOn(prisma.organizerVerification, 'count').mockResolvedValueOnce(1);

      const result = await organizerRepository.list({ status: 'PENDING', limit: 10, offset: 0 });

      expect(prisma.organizerVerification.findMany).toHaveBeenCalledWith({
        where: { status: 'PENDING' },
        take: 10,
        skip: 0,
        orderBy: { submittedAt: 'desc' },
        include: expect.any(Object),
      });
      expect(prisma.organizerVerification.count).toHaveBeenCalledWith({
        where: { status: 'PENDING' },
      });
      expect(result).toEqual({ applications: mockList, total: 1 });
    });
  });

  describe('atomicUpdateStatus', () => {
    it('should execute updateMany with id and expectedStatus', async () => {
      vi.spyOn(prisma.organizerVerification, 'updateMany').mockResolvedValueOnce({ count: 1 });

      const result = await organizerRepository.atomicUpdateStatus({
        id: 'v-1',
        expectedStatus: 'PENDING',
        data: {
          status: 'APPROVED',
          reviewedBy: 'admin-uuid',
        },
      });

      expect(prisma.organizerVerification.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'v-1',
          status: 'PENDING',
        },
        data: {
          status: 'APPROVED',
          reviewedBy: 'admin-uuid',
        },
      });
      expect(result).toEqual({ count: 1 });
    });
  });

  describe('getOrganizerOverview', () => {
    it('should aggregate counts and financial metrics for an organizer', async () => {
      vi.spyOn(prisma.event, 'count')
        .mockResolvedValueOnce(5) // totalEvents
        .mockResolvedValueOnce(2); // upcomingEvents
      vi.spyOn(prisma.event, 'groupBy').mockResolvedValueOnce([
        { status: 'PUBLISHED', _count: { id: 3 } },
      ]);
      vi.spyOn(prisma.ticket, 'count').mockResolvedValueOnce(150);
      vi.spyOn(prisma.payment, 'aggregate')
        .mockResolvedValueOnce({
          _sum: { amount: 15000, platformFee: 750, organizerAmount: 14250 },
          _count: { id: 100 },
        })
        .mockResolvedValueOnce({
          _sum: { amount: 500 },
          _count: { id: 2 },
        });
      vi.spyOn(prisma.refund, 'count').mockResolvedValueOnce(2);

      const overview = await organizerRepository.getOrganizerOverview('org-1');

      expect(overview.totalEvents).toBe(5);
      expect(overview.upcomingEvents).toBe(2);
      expect(overview.ticketsSold).toBe(150);
      expect(overview.successfulPayments._sum.amount).toBe(15000);
      expect(overview.refundedPayments._sum.amount).toBe(500);
      expect(overview.refundsCount).toBe(2);
    });
  });

  describe('getEventSalesSummary', () => {
    it('should retrieve event sales metrics and ticket tier breakdowns', async () => {
      const eventId = '11111111-1111-1111-1111-111111111111';
      vi.spyOn(prisma.event, 'findUnique').mockResolvedValueOnce({
        id: eventId,
        title: 'Tech Summit',
        status: 'PUBLISHED',
        organizerId: 'org-1',
      });
      vi.spyOn(prisma.payment, 'aggregate')
        .mockResolvedValueOnce({
          _sum: { amount: 10000, platformFee: 500, organizerAmount: 9500 },
          _count: { id: 50 },
        })
        .mockResolvedValueOnce({
          _sum: { amount: 200 },
          _count: { id: 1 },
        });
      vi.spyOn(prisma.refund, 'groupBy').mockResolvedValueOnce([
        { status: 'PROCESSED', _sum: { amount: 200 }, _count: { id: 1 } },
      ]);
      vi.spyOn(prisma.ticketType, 'findMany').mockResolvedValueOnce([
        { id: 'tt-1', name: 'VIP', price: '200.00', quantity: 50, soldQuantity: 30 },
      ]);

      const summary = await organizerRepository.getEventSalesSummary(eventId, {
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-01-31T23:59:59.999Z',
      });

      expect(summary.event.title).toBe('Tech Summit');
      expect(summary.successfulPayments._sum.amount).toBe(10000);
      expect(summary.refundsByStatus).toHaveLength(1);
      expect(summary.ticketTiers).toHaveLength(1);
    });
  });

  describe('getEventAttendees', () => {
    it('should query attendees with search and enrich with notification log email', async () => {
      const mockTickets = [
        {
          id: 'tick-1',
          ticketCode: 'RLY-1234',
          status: 'VALID',
          checkedInAt: null,
          createdAt: new Date(),
          order: {
            id: 'ord-1',
            userId: 'user-1',
            createdAt: new Date(),
            user: { id: 'user-1', name: 'Alice Smith', username: 'alice' },
            ticketType: { id: 'tt-1', name: 'General Admission', price: '100.00' },
          },
        },
      ];

      vi.spyOn(prisma.ticket, 'findMany').mockResolvedValueOnce(mockTickets);
      vi.spyOn(prisma.ticket, 'count').mockResolvedValueOnce(1);
      vi.spyOn(prisma.notificationLog, 'findMany').mockResolvedValueOnce([
        { userId: 'user-1', recipient: 'alice@example.com' },
      ]);

      const result = await organizerRepository.getEventAttendees('event-1', {
        search: 'Alice',
        page: 1,
        limit: 20,
      });

      expect(result.total).toBe(1);
      expect(result.tickets[0].order.user.email).toBe('alice@example.com');
    });
  });

  describe('streamEventAttendeesBatch', () => {
    it('should paginate with cursor and detect hasMore', async () => {
      const mockBatch = [
        {
          id: 't-1',
          ticketCode: 'T1',
          order: { userId: 'u-1', user: { id: 'u-1', name: 'User 1' } },
        },
        {
          id: 't-2',
          ticketCode: 'T2',
          order: { userId: 'u-2', user: { id: 'u-2', name: 'User 2' } },
        },
      ];

      vi.spyOn(prisma.ticket, 'findMany').mockResolvedValueOnce(mockBatch);
      vi.spyOn(prisma.notificationLog, 'findMany').mockResolvedValueOnce([]);

      const result = await organizerRepository.streamEventAttendeesBatch({
        eventId: 'event-1',
        take: 1,
      });

      expect(result.hasMore).toBe(true);
      expect(result.items).toHaveLength(1);
      expect(result.nextCursor).toBe('t-1');
    });
  });

  describe('getEventAnalyticsData', () => {
    it('should query check-in counts, capacities, and daily sales trend', async () => {
      const eventId = '22222222-2222-2222-2222-222222222222';
      vi.spyOn(prisma.event, 'findUnique').mockResolvedValueOnce({
        id: eventId,
        title: 'Music Fest',
      });
      vi.spyOn(prisma.ticket, 'count')
        .mockResolvedValueOnce(200) // total
        .mockResolvedValueOnce(190) // valid
        .mockResolvedValueOnce(95) // checkedIn
        .mockResolvedValueOnce(10); // cancelled
      vi.spyOn(prisma.ticketType, 'aggregate').mockResolvedValueOnce({
        _sum: { quantity: 250, soldQuantity: 200 },
      });
      vi.spyOn(prisma.order, 'groupBy').mockResolvedValueOnce([
        { status: 'PAID', _count: { id: 150 } },
      ]);
      vi.spyOn(prisma, '$queryRaw').mockResolvedValueOnce([
        {
          date: '2026-06-01T00:00:00.000Z',
          ticketsSold: 50,
          grossRevenue: '5000.00',
          platformFee: '250.00',
          netRevenue: '4750.00',
        },
      ]);

      const result = await organizerRepository.getEventAnalyticsData(eventId);

      expect(result.checkInStats.totalTickets).toBe(200);
      expect(result.checkInStats.checkedInTickets).toBe(95);
      expect(result.capacityStats.totalCapacity).toBe(250);
      expect(result.salesTrend).toHaveLength(1);
    });
  });

  describe('getOrganizerPayoutBalance', () => {
    it('should calculate available balance by subtracting refunds and active payouts from completed net sales', async () => {
      const organizerId = '11111111-1111-1111-1111-111111111111';
      vi.spyOn(prisma, '$queryRaw').mockResolvedValueOnce([
        { netSales: '10000.00', refundsAmount: '500.00' },
      ]);
      vi.spyOn(prisma.payout, 'aggregate').mockResolvedValueOnce({
        _sum: { amount: '2000.00' },
        _count: { id: 2 },
      });
      vi.spyOn(prisma.platformSettings, 'findFirst').mockResolvedValueOnce({
        minPayoutAmount: '500.00',
      });

      const result = await organizerRepository.getOrganizerPayoutBalance(organizerId);

      expect(result.completedNetSales.toString()).toBe('10000');
      expect(result.refundsDeducted.toString()).toBe('500');
      expect(result.totalPayoutsDeducted.toString()).toBe('2000');
      expect(result.availableBalance.toString()).toBe('7500');
      expect(result.minPayoutAmount.toString()).toBe('500');
      expect(result.activePayoutsCount).toBe(2);
    });

    it('should return 0 available balance if payouts exceed sales (never negative)', async () => {
      const organizerId = '11111111-1111-1111-1111-111111111111';
      vi.spyOn(prisma, '$queryRaw').mockResolvedValueOnce([
        { netSales: '1000.00', refundsAmount: '200.00' },
      ]);
      vi.spyOn(prisma.payout, 'aggregate').mockResolvedValueOnce({
        _sum: { amount: '1500.00' },
        _count: { id: 1 },
      });
      vi.spyOn(prisma.platformSettings, 'findFirst').mockResolvedValueOnce(null);

      const result = await organizerRepository.getOrganizerPayoutBalance(organizerId);

      expect(result.availableBalance.toString()).toBe('0');
      expect(result.minPayoutAmount.toString()).toBe('500');
    });
  });

  describe('lockOrganizerForPayout', () => {
    it('should execute SELECT FOR UPDATE inside the given transaction', async () => {
      const organizerId = '11111111-1111-1111-1111-111111111111';
      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValueOnce([{ id: organizerId }]),
      };

      const result = await organizerRepository.lockOrganizerForPayout(organizerId, mockTx);

      expect(mockTx.$queryRaw).toHaveBeenCalled();
      expect(result).toEqual({ id: organizerId });
    });
  });

  describe('createPayout', () => {
    it('should insert a payout record with default PENDING status', async () => {
      const payoutData = {
        organizerId: '11111111-1111-1111-1111-111111111111',
        amount: '1500.00',
        bankCode: 'cbe',
        bankName: 'Commercial Bank of Ethiopia',
        accountNumber: '100012345678',
        accountName: 'John Doe',
        payoutReference: 'PO-20261109-123456',
      };

      vi.spyOn(prisma.payout, 'create').mockResolvedValueOnce({
        id: 'p-1',
        status: 'PENDING',
        ...payoutData,
      });

      const result = await organizerRepository.createPayout(payoutData);

      expect(prisma.payout.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organizerId: payoutData.organizerId,
            amount: payoutData.amount,
            status: 'PENDING',
            payoutReference: payoutData.payoutReference,
          }),
        })
      );
      expect(result.id).toBe('p-1');
      expect(result.status).toBe('PENDING');
    });
  });

  describe('findPayoutById', () => {
    it('should query payout by UUID or reference', async () => {
      const payoutId = '11111111-1111-4111-a111-111111111111';
      vi.spyOn(prisma.payout, 'findFirst').mockResolvedValueOnce({
        id: payoutId,
        payoutReference: 'PO-20261109-123456',
        amount: '500.00',
      });

      const result = await organizerRepository.findPayoutById(payoutId);

      expect(prisma.payout.findFirst).toHaveBeenCalledWith({
        where: { OR: [{ id: payoutId }, { payoutReference: payoutId }] },
        select: expect.any(Object),
      });
      expect(result.id).toBe(payoutId);
    });
  });

  describe('listOrganizerPayouts', () => {
    it('should paginate and filter payouts by status and date range', async () => {
      const organizerId = '11111111-1111-1111-1111-111111111111';
      vi.spyOn(prisma.payout, 'count').mockResolvedValueOnce(1);
      vi.spyOn(prisma.payout, 'findMany').mockResolvedValueOnce([
        { id: 'p-1', status: 'COMPLETED' },
      ]);

      const result = await organizerRepository.listOrganizerPayouts(organizerId, {
        status: 'COMPLETED',
        from: '2026-01-01',
        to: '2026-12-31',
        page: 1,
        limit: 10,
      });

      expect(prisma.payout.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          organizerId,
          status: 'COMPLETED',
          createdAt: {
            gte: new Date('2026-01-01'),
            lte: new Date('2026-12-31'),
          },
        }),
      });
      expect(result.total).toBe(1);
      expect(result.payouts).toHaveLength(1);
    });
  });

  describe('updatePayout', () => {
    it('should update payout status and gateway reference', async () => {
      const payoutId = '11111111-1111-1111-1111-111111111111';
      vi.spyOn(prisma.payout, 'update').mockResolvedValueOnce({
        id: payoutId,
        status: 'COMPLETED',
        gatewayReference: 'CHAPA-TX-999',
      });

      const result = await organizerRepository.updatePayout(payoutId, {
        status: 'COMPLETED',
        gatewayReference: 'CHAPA-TX-999',
      });

      expect(prisma.payout.update).toHaveBeenCalledWith({
        where: { id: payoutId },
        data: {
          status: 'COMPLETED',
          gatewayReference: 'CHAPA-TX-999',
        },
        select: expect.any(Object),
      });
      expect(result.status).toBe('COMPLETED');
    });
  });
});
