import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as adminService from '../src/modules/admin/service.js';
import { NotFoundError } from '../src/utils/errors.js';

describe('Admin Routes Integration Tests', () => {
  const adminId = '11111111-1111-1111-1111-111111111111';
  const organizerId = '22222222-2222-2222-2222-222222222222';
  const userId = '33333333-3333-3333-3333-333333333333';
  const sampleUuid = '44444444-4444-4444-4444-444444444444';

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

  describe('Authentication & Authorization Gateways across /api/admin/*', () => {
    it('should return 401 Unauthorized when unauthenticated', async () => {
      const res = await request(app).get('/api/admin/dashboard');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 403 Forbidden when called by a standard user', async () => {
      mockAuthAs({ id: userId, name: 'Standard User', role: 'USER' });

      const res = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', 'Bearer valid-user-token');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 403 Forbidden when called by an organizer', async () => {
      mockAuthAs({ id: organizerId, name: 'Organizer User', role: 'ORGANIZER' });

      const res = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', 'Bearer valid-org-token');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /api/admin/dashboard', () => {
    it('should return 200 and platform dashboard overview for ADMIN', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getDashboardOverview').mockResolvedValue({
        users: { total: 100, byRole: { USER: 85, ORGANIZER: 14, ADMIN: 1 } },
        organizers: { totalApproved: 14, pendingApplications: 2 },
        events: { total: 25, byStatus: { PUBLISHED: 15 }, flaggedForModeration: 1 },
        financials: {
          grossMerchandiseValue: '250000.00',
          platformFeesCollected: '12500.00',
          netOrganizerRevenue: '237500.00',
          totalRefundedAmount: '2000.00',
          successfulPaymentsCount: 500,
          refundedPaymentsCount: 4,
        },
        actionablePending: {
          pendingOrganizerApplications: 2,
          pendingRefundRequests: 1,
          flaggedEvents: 1,
        },
      });

      const res = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.users.total).toBe(100);
      expect(res.body.data.financials.grossMerchandiseValue).toBe('250000.00');
    });
  });

  describe('GET /api/admin/transactions', () => {
    it('should return 200 with paginated transactions list', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'listTransactions').mockResolvedValue({
        transactions: [
          {
            id: sampleUuid,
            transactionId: 'TX-1001',
            amount: '500.00',
            status: 'SUCCESS',
            platformFee: '25.00',
            organizerAmount: '475.00',
          },
        ],
        meta: { total: 1, page: 1, limit: 20 },
      });

      const res = await request(app)
        .get('/api/admin/transactions?status=SUCCESS&page=1&limit=20')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].transactionId).toBe('TX-1001');
      expect(res.body.meta.total).toBe(1);
    });

    it('should return 400 when status filter is invalid', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      const res = await request(app)
        .get('/api/admin/transactions?status=INVALID_STATUS')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/admin/transactions/:id', () => {
    it('should return 200 and detailed transaction entity projection', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getTransactionDetail').mockResolvedValue({
        id: sampleUuid,
        transactionId: 'TX-1001',
        amount: '500.00',
        status: 'SUCCESS',
        order: { id: 'order-1', quantity: 2 },
        buyer: { name: 'Buyer John' },
        event: { title: 'Addis Live' },
        tickets: [],
        refunds: [],
      });

      const res = await request(app)
        .get(`/api/admin/transactions/${sampleUuid}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(sampleUuid);
      expect(res.body.data.event.title).toBe('Addis Live');
    });

    it('should return 404 when transaction is not found', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getTransactionDetail').mockRejectedValue(
        new NotFoundError('Transaction not found')
      );

      const res = await request(app)
        .get('/api/admin/transactions/non-existent-id')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /api/admin/settlements', () => {
    it('should return 200 and organizer settlements overview', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getOrganizerSettlements').mockResolvedValue({
        settlements: [
          {
            organizer: { id: organizerId, name: 'Sound Corp', businessName: 'Sound Corp LLC' },
            completedEventsCount: 3,
            grossSales: '120000.00',
            platformFees: '6000.00',
            netSales: '114000.00',
            refundsAmount: '1000.00',
            netPayableBalance: '113000.00',
          },
        ],
        meta: { total: 1, page: 1, limit: 20 },
      });

      const res = await request(app)
        .get('/api/admin/settlements')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].netPayableBalance).toBe('113000.00');
    });
  });

  describe('GET /api/admin/settlements/:id', () => {
    it('should return 200 and event-level breakdown for an organizer', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getOrganizerSettlementDetail').mockResolvedValue({
        organizer: { id: organizerId, name: 'Sound Corp' },
        events: [
          {
            id: 'event-1',
            title: 'Rock Concert',
            status: 'COMPLETED',
            grossSales: '50000.00',
            payableBalance: '47500.00',
          },
        ],
        totals: {
          grossSales: '50000.00',
          netPayableBalance: '47500.00',
        },
      });

      const res = await request(app)
        .get(`/api/admin/settlements/${organizerId}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.totals.netPayableBalance).toBe('47500.00');
    });

    it('should return 400 when organizer identifier is not a valid UUID', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      const res = await request(app)
        .get('/api/admin/settlements/invalid-uuid')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 when organizer is not found', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getOrganizerSettlementDetail').mockRejectedValue(
        new NotFoundError('Organizer not found')
      );

      const res = await request(app)
        .get(`/api/admin/settlements/${sampleUuid}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET & PATCH /api/admin/platform-fees', () => {
    it('GET should return 200 with platform fee settings and history', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getPlatformFees').mockResolvedValue({
        currentRate: '5.00',
        totalCollected: '50000.00',
        history: [],
      });

      const res = await request(app)
        .get('/api/admin/platform-fees')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.currentRate).toBe('5.00');
    });

    it('PATCH should return 200 and updated rate on valid update payload', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'updatePlatformFee').mockResolvedValue({
        currentRate: '7.50',
        updatedAt: new Date().toISOString(),
        historyEntry: {
          id: sampleUuid,
          feePercent: '7.50',
          reason: 'Commission adjustment',
        },
      });

      const res = await request(app)
        .patch('/api/admin/platform-fees')
        .set('Authorization', 'Bearer admin-token')
        .send({ feePercent: 7.5, reason: 'Commission adjustment' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.currentRate).toBe('7.50');
    });

    it('PATCH should return 400 when feePercent is missing or outside valid range', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      const res = await request(app)
        .patch('/api/admin/platform-fees')
        .set('Authorization', 'Bearer admin-token')
        .send({ feePercent: 150 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/admin/audit-logs and /api/admin/audit-logs/:id', () => {
    it('GET /api/admin/audit-logs should return 200 with paginated audit logs', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'listAuditLogs').mockResolvedValue({
        logs: [
          {
            id: sampleUuid,
            action: 'EVENT_PUBLISHED',
            entityType: 'EVENT',
            entityId: sampleUuid,
            createdAt: new Date().toISOString(),
          },
        ],
        meta: { total: 1, page: 1, limit: 20 },
      });

      const res = await request(app)
        .get('/api/admin/audit-logs?page=1&limit=20')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].action).toBe('EVENT_PUBLISHED');
    });

    it('GET /api/admin/audit-logs/:id should return 200 for an existing log', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getAuditLogById').mockResolvedValue({
        id: sampleUuid,
        action: 'PLATFORM_FEE_CHANGED',
        entityType: 'PLATFORM_SETTINGS',
        entityId: sampleUuid,
        metadata: { before: '5.00', after: '7.50' },
      });

      const res = await request(app)
        .get(`/api/admin/audit-logs/${sampleUuid}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(sampleUuid);
    });

    it('GET /api/admin/audit-logs/:id should return 404 when log does not exist', async () => {
      mockAuthAs({ id: adminId, name: 'Admin User', role: 'ADMIN' });

      vi.spyOn(adminService, 'getAuditLogById').mockRejectedValue(
        new NotFoundError('Audit log entry not found')
      );

      const res = await request(app)
        .get(`/api/admin/audit-logs/${sampleUuid}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });
});

