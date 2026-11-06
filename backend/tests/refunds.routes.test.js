import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as paymentService from '../src/modules/payments/service.js';

describe('Refunds Routes & Admin Governance Integration Tests', () => {
  const userId = '33333333-3333-3333-3333-333333333333';
  const adminId = '11111111-1111-1111-1111-111111111111';
  const paymentId = '55555555-5555-5555-5555-555555555555';
  const refundId = '66666666-6666-6666-6666-666666666666';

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

  describe('POST /api/payments/:id/refund', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app)
        .post(`/api/payments/${paymentId}/refund`)
        .send({ reason: 'Family medical emergency' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 400 if reason is missing or invalid', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer' });

      const res = await request(app)
        .post(`/api/payments/${paymentId}/refund`)
        .set('Authorization', 'Bearer valid-user-token')
        .send({ reason: 'hi' }); // Less than 5 characters

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 201 when customer requests a refund', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer' });

      vi.spyOn(paymentService, 'requestRefund').mockResolvedValue({
        id: refundId,
        paymentId,
        orderId: 'ord-1',
        amount: '250.00',
        status: 'REQUESTED',
        reason: 'Family medical emergency',
      });

      const res = await request(app)
        .post(`/api/payments/${paymentId}/refund`)
        .set('Authorization', 'Bearer valid-user-token')
        .send({ reason: 'Family medical emergency' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(refundId);
      expect(res.body.data.status).toBe('REQUESTED');
    });

    it('should return 200 when administrator executes direct refund', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN', name: 'SuperAdmin' });

      vi.spyOn(paymentService, 'directRefund').mockResolvedValue({
        id: refundId,
        paymentId,
        orderId: 'ord-1',
        amount: '250.00',
        status: 'PROCESSED',
        chapaRefundRef: 'chapa_direct_ref',
      });

      const res = await request(app)
        .post(`/api/payments/${paymentId}/refund`)
        .set('Authorization', 'Bearer valid-admin-token')
        .send({ reason: 'Administrative direct resolution' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PROCESSED');
    });
  });

  describe('GET /api/admin/refunds', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/admin/refunds');
      expect(res.status).toBe(401);
    });

    it('should return 403 if authenticated user is not an administrator', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer' });

      const res = await request(app)
        .get('/api/admin/refunds')
        .set('Authorization', 'Bearer valid-user-token');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 200 with paginated refunds list for administrators', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN', name: 'SuperAdmin' });

      vi.spyOn(paymentService, 'listRefunds').mockResolvedValue({
        refunds: [
          {
            id: refundId,
            status: 'REQUESTED',
            amount: '250.00',
          },
        ],
        meta: { total: 1, page: 1, limit: 20 },
      });

      const res = await request(app)
        .get('/api/admin/refunds?status=REQUESTED&page=1&limit=20')
        .set('Authorization', 'Bearer valid-admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('POST /api/admin/refunds/:id/approve', () => {
    it('should return 403 if caller is not an administrator', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer' });

      const res = await request(app)
        .post(`/api/admin/refunds/${refundId}/approve`)
        .set('Authorization', 'Bearer valid-user-token');

      expect(res.status).toBe(403);
    });

    it('should return 200 and approved refund payload when executed by admin', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN', name: 'SuperAdmin' });

      vi.spyOn(paymentService, 'approveRefund').mockResolvedValue({
        id: refundId,
        status: 'PROCESSED',
        chapaRefundRef: 'chapa_ref_123',
      });

      const res = await request(app)
        .post(`/api/admin/refunds/${refundId}/approve`)
        .set('Authorization', 'Bearer valid-admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PROCESSED');
    });
  });

  describe('POST /api/admin/refunds/:id/reject', () => {
    it('should return 400 if rejectionReason is missing', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN', name: 'SuperAdmin' });

      const res = await request(app)
        .post(`/api/admin/refunds/${refundId}/reject`)
        .set('Authorization', 'Bearer valid-admin-token')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 200 and rejected refund payload when executed by admin', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN', name: 'SuperAdmin' });

      vi.spyOn(paymentService, 'rejectRefund').mockResolvedValue({
        id: refundId,
        status: 'REJECTED',
        rejectionReason: 'Event date passed and tickets were active',
      });

      const res = await request(app)
        .post(`/api/admin/refunds/${refundId}/reject`)
        .set('Authorization', 'Bearer valid-admin-token')
        .send({ rejectionReason: 'Event date passed and tickets were active' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('REJECTED');
    });
  });
});

