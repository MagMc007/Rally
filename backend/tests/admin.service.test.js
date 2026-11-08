import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import * as adminService from '../src/modules/admin/service.js';
import * as adminRepository from '../src/modules/admin/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import * as dbClient from '../src/database/client.js';
import { NotFoundError, ValidationError } from '../src/utils/errors.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../src/modules/audit/constants.js';

describe('Admin Service Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('formatDecimal helper', () => {
    it('should format null and undefined to "0.00"', () => {
      expect(adminService.formatDecimal(null)).toBe('0.00');
      expect(adminService.formatDecimal(undefined)).toBe('0.00');
    });

    it('should format numeric, string, and Decimal values', () => {
      expect(adminService.formatDecimal(150)).toBe('150.00');
      expect(adminService.formatDecimal('49.9')).toBe('49.90');
      expect(adminService.formatDecimal(new Prisma.Decimal('123.456'))).toBe('123.46');
    });
  });

  describe('getDashboardOverview', () => {
    it('should aggregate and format platform metrics correctly', async () => {
      vi.spyOn(adminRepository, 'getPlatformOverview').mockResolvedValue({
        totalUsers: 120,
        usersByRole: [
          { role: 'USER', _count: { id: 100 } },
          { role: 'ORGANIZER', _count: { id: 18 } },
          { role: 'ADMIN', _count: { id: 2 } },
        ],
        approvedOrganizers: 18,
        pendingOrganizerApplications: 4,
        totalEvents: 45,
        eventsByStatus: [
          { status: 'PUBLISHED', _count: { id: 20 } },
          { status: 'DRAFT', _count: { id: 10 } },
          { status: 'COMPLETED', _count: { id: 15 } },
        ],
        flaggedEvents: 3,
        successfulPayments: {
          _sum: {
            amount: new Prisma.Decimal('150000.00'),
            platformFee: new Prisma.Decimal('7500.00'),
            organizerAmount: new Prisma.Decimal('142500.00'),
          },
          _count: { id: 300 },
        },
        refundedPayments: {
          _sum: { amount: new Prisma.Decimal('5000.00') },
          _count: { id: 10 },
        },
        pendingRefundRequests: 2,
        processedRefunds: {
          _sum: { amount: new Prisma.Decimal('5000.00') },
          _count: { id: 10 },
        },
      });

      const overview = await adminService.getDashboardOverview();

      expect(overview.users.total).toBe(120);
      expect(overview.users.byRole.USER).toBe(100);
      expect(overview.users.byRole.ORGANIZER).toBe(18);
      expect(overview.users.byRole.ADMIN).toBe(2);

      expect(overview.organizers.totalApproved).toBe(18);
      expect(overview.organizers.pendingApplications).toBe(4);

      expect(overview.events.total).toBe(45);
      expect(overview.events.byStatus.PUBLISHED).toBe(20);
      expect(overview.events.flaggedForModeration).toBe(3);

      expect(overview.financials.grossMerchandiseValue).toBe('150000.00');
      expect(overview.financials.platformFeesCollected).toBe('7500.00');
      expect(overview.financials.netOrganizerRevenue).toBe('142500.00');
      expect(overview.financials.totalRefundedAmount).toBe('5000.00');
      expect(overview.financials.successfulPaymentsCount).toBe(300);

      expect(overview.actionablePending.pendingOrganizerApplications).toBe(4);
      expect(overview.actionablePending.pendingRefundRequests).toBe(2);
      expect(overview.actionablePending.flaggedEvents).toBe(3);
    });
  });

  describe('listTransactions', () => {
    it('should list transactions and format decimal fields and pagination metadata', async () => {
      vi.spyOn(adminRepository, 'listTransactions').mockResolvedValue({
        transactions: [
          {
            id: 'p1',
            transactionId: 'TX-12345',
            amount: new Prisma.Decimal('500.00'),
            status: 'SUCCESS',
            paymentMethod: 'Telebirr',
            platformFee: new Prisma.Decimal('25.00'),
            organizerAmount: new Prisma.Decimal('475.00'),
            paidAt: new Date('2026-11-01T10:00:00Z'),
            createdAt: new Date('2026-11-01T09:55:00Z'),
            order: {
              id: 'o1',
              quantity: 2,
              totalAmount: new Prisma.Decimal('500.00'),
              status: 'PAID',
              createdAt: new Date('2026-11-01T09:50:00Z'),
              user: { id: 'u1', name: 'Buyer One', username: 'buyer1' },
              ticketType: {
                id: 'tt1',
                name: 'VIP Ticket',
                price: new Prisma.Decimal('250.00'),
                event: {
                  id: 'ev1',
                  title: 'Music Gala',
                  organizerId: 'org1',
                  organizer: {
                    id: 'org1',
                    name: 'Organizer One',
                    username: 'org1',
                    organizerVerification: { businessName: 'Rally Events Corp' },
                  },
                },
              },
            },
            refunds: [
              {
                id: 'ref1',
                amount: new Prisma.Decimal('0.00'),
                status: 'REQUESTED',
                createdAt: new Date(),
              },
            ],
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      });

      const result = await adminService.listTransactions({ page: 1, limit: 20 });

      expect(result.transactions).toHaveLength(1);
      const tx = result.transactions[0];
      expect(tx.id).toBe('p1');
      expect(tx.amount).toBe('500.00');
      expect(tx.platformFee).toBe('25.00');
      expect(tx.organizerAmount).toBe('475.00');
      expect(tx.order.totalAmount).toBe('500.00');
      expect(tx.order.ticketType.price).toBe('250.00');
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
    });
  });

  describe('getTransactionDetail', () => {
    it('should throw NotFoundError if transaction is not found', async () => {
      vi.spyOn(adminRepository, 'findTransactionById').mockResolvedValue(null);

      await expect(adminService.getTransactionDetail('non-existent-id')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should return detailed formatted projection for an existing transaction', async () => {
      vi.spyOn(adminRepository, 'findTransactionById').mockResolvedValue({
        id: 'p1',
        transactionId: 'TX-999',
        amount: new Prisma.Decimal('1000.00'),
        status: 'SUCCESS',
        paymentMethod: 'Card',
        platformFee: new Prisma.Decimal('50.00'),
        organizerAmount: new Prisma.Decimal('950.00'),
        paidAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        buyerEmail: 'buyer@example.com',
        order: {
          id: 'o1',
          quantity: 4,
          totalAmount: new Prisma.Decimal('1000.00'),
          status: 'PAID',
          createdAt: new Date(),
          expiresAt: null,
          user: {
            id: 'u1',
            name: 'John Buyer',
            username: 'jbuyer',
            role: 'USER',
            createdAt: new Date(),
          },
          ticketType: {
            id: 'tt1',
            name: 'General Admission',
            price: new Prisma.Decimal('250.00'),
            event: {
              id: 'ev1',
              title: 'Summer Fest',
              description: 'Annual Festival',
              location: 'Addis Ababa',
              startAt: new Date(),
              endAt: new Date(),
              status: 'COMPLETED',
              organizer: {
                id: 'org1',
                name: 'Mega Events',
                username: 'mega_events',
                organizerVerification: {
                  businessName: 'Mega Corp LLC',
                  applicantEmail: 'mega@events.com',
                },
              },
            },
          },
          tickets: [
            {
              id: 't1',
              ticketCode: 'RLY-ABC',
              status: 'VALID',
              checkedInAt: null,
              createdAt: new Date(),
            },
          ],
        },
        refunds: [],
      });

      const detail = await adminService.getTransactionDetail('p1');

      expect(detail.id).toBe('p1');
      expect(detail.amount).toBe('1000.00');
      expect(detail.buyer.email).toBe('buyer@example.com');
      expect(detail.event.title).toBe('Summer Fest');
      expect(detail.tickets).toHaveLength(1);
    });
  });

  describe('getOrganizerSettlements & getOrganizerSettlementDetail', () => {
    it('should return settlement overview ledger', async () => {
      vi.spyOn(adminRepository, 'getOrganizerSettlementsOverview').mockResolvedValue({
        items: [
          {
            organizer: {
              id: 'org1',
              name: 'Festival Org',
              username: 'fest_org',
              businessName: 'Festivals Inc',
              email: 'info@festivals.com',
            },
            completedEventsCount: 3,
            successfulPaymentsCount: 150,
            grossSales: '75000.00',
            platformFees: '3750.00',
            netSales: '71250.00',
            refundsAmount: '1250.00',
            netPayableBalance: '70000.00',
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      });

      const res = await adminService.getOrganizerSettlements({ page: 1, limit: 20 });

      expect(res.settlements).toHaveLength(1);
      expect(res.settlements[0].netPayableBalance).toBe('70000.00');
      expect(res.meta.total).toBe(1);
    });

    it('should throw NotFoundError if organizer is not found for settlement detail', async () => {
      vi.spyOn(adminRepository, 'getOrganizerSettlementDetail').mockResolvedValue(null);

      await expect(
        adminService.getOrganizerSettlementDetail('unknown-org-id')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('Platform Fee Configuration & Updates', () => {
    it('should return fee configuration and collection total', async () => {
      vi.spyOn(adminRepository, 'getPlatformFeeConfig').mockResolvedValue({
        currentRate: '6.50',
        totalCollected: '45000.00',
        history: [],
      });

      const feeConfig = await adminService.getPlatformFees();

      expect(feeConfig.currentRate).toBe('6.50');
      expect(feeConfig.totalCollected).toBe('45000.00');
    });

    it('should reject invalid fee percentages with ValidationError', async () => {
      await expect(
        adminService.updatePlatformFee({
          feePercent: -5,
          adminUser: { id: 'admin1' },
        })
      ).rejects.toThrow(ValidationError);

      await expect(
        adminService.updatePlatformFee({
          feePercent: 105,
          adminUser: { id: 'admin1' },
        })
      ).rejects.toThrow(ValidationError);

      await expect(
        adminService.updatePlatformFee({
          feePercent: 'invalid-number',
          adminUser: { id: 'admin1' },
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should update platform fee atomically and record audit log', async () => {
      const mockTx = {
        platformSettings: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'ps-1',
            platformFeePercent: new Prisma.Decimal('5.00'),
          }),
        },
      };

      vi.spyOn(dbClient, 'withTransaction').mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      vi.spyOn(adminRepository, 'updatePlatformFee').mockResolvedValue({
        setting: {
          id: 'ps-1',
          platformFeePercent: new Prisma.Decimal('7.50'),
          updatedAt: new Date('2026-11-08T12:00:00Z'),
        },
        history: {
          id: 'pfh-1',
          platformFeePercent: new Prisma.Decimal('7.50'),
          effectiveFrom: new Date('2026-11-08T12:00:00Z'),
          reason: 'Periodic commission review',
          changer: {
            id: 'admin1',
            name: 'Super Admin',
            username: 'superadmin',
          },
        },
      });

      const auditLogSpy = vi.spyOn(auditService, 'log').mockResolvedValue({});

      const result = await adminService.updatePlatformFee({
        feePercent: 7.5,
        reason: 'Periodic commission review',
        adminUser: { id: 'admin1' },
        auditContext: { ip: '127.0.0.1' },
      });

      expect(result.currentRate).toBe('7.50');
      expect(result.historyEntry.feePercent).toBe('7.50');
      expect(auditLogSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'admin1',
          action: AUDIT_ACTIONS.PLATFORM_FEE_CHANGED,
          entityType: AUDIT_ENTITIES.PLATFORM_SETTINGS,
          metadata: expect.objectContaining({
            previousFeePercent: '5.00',
            newFeePercent: '7.50',
            reason: 'Periodic commission review',
          }),
          ip: '127.0.0.1',
        }),
        mockTx
      );
    });
  });

  describe('Audit Log Querying', () => {
    it('should list audit logs with pagination metadata', async () => {
      vi.spyOn(auditService, 'listLogs').mockResolvedValue({
        logs: [
          {
            id: 'al-1',
            action: 'EVENT_PUBLISHED',
            entityType: 'EVENT',
            entityId: 'ev-1',
            createdAt: new Date(),
          },
        ],
        total: 1,
      });

      const result = await adminService.listAuditLogs({ page: 1, limit: 20 });

      expect(result.logs).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    });

    it('should throw NotFoundError if audit log is not found by ID', async () => {
      vi.spyOn(auditService, 'getById').mockResolvedValue(null);

      await expect(adminService.getAuditLogById('non-existent-log')).rejects.toThrow(
        NotFoundError
      );
    });
  });
});

