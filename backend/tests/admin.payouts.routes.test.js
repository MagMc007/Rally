import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as adminService from '../src/modules/admin/service.js';
import { NotFoundError } from '../src/utils/errors.js';

describe('Admin Payout Surveillance Routes Integration Tests', () => {
  const adminId = '11111111-1111-1111-1111-111111111111';
  const organizerId = '22222222-2222-2222-2222-222222222222';
  const payoutId = '33333333-3333-3333-3333-333333333333';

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

  describe('Authorization on /api/admin/payouts/*', () => {
    it('should reject unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/admin/payouts');
      expect(res.status).toBe(401);
    });

    it('should reject organizer access to admin payout surveillance with 403', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      const res = await request(app)
        .get('/api/admin/payouts')
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/admin/payouts', () => {
    it('should return 200 with platform-wide payouts list for ADMIN', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN' });

      vi.spyOn(adminService, 'listPlatformPayouts').mockResolvedValueOnce({
        payouts: [
          {
            id: payoutId,
            organizerId,
            amount: '1200.00',
            status: 'COMPLETED',
            organizer: { id: organizerId, name: 'Organizer 1' },
          },
        ],
        meta: { total: 1, page: 1, limit: 20 },
      });

      const res = await request(app)
        .get('/api/admin/payouts')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/admin/payouts/:id', () => {
    it('should return 200 with detailed payout inspection for ADMIN', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN' });

      vi.spyOn(adminService, 'getPlatformPayoutDetail').mockResolvedValueOnce({
        id: payoutId,
        organizerId,
        amount: '1200.00',
        status: 'COMPLETED',
        organizer: { id: organizerId, name: 'Organizer 1' },
      });

      const res = await request(app)
        .get(`/api/admin/payouts/${payoutId}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(payoutId);
    });

    it('should return 404 if payout record is not found', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN' });

      vi.spyOn(adminService, 'getPlatformPayoutDetail').mockRejectedValueOnce(
        new NotFoundError('Payout record not found')
      );

      const res = await request(app)
        .get(`/api/admin/payouts/${payoutId}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/admin/platform-settings', () => {
    it('should update platform minimum payout threshold with 200', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN' });

      vi.spyOn(adminService, 'updatePlatformSettings').mockResolvedValueOnce({
        id: 'settings-1',
        minPayoutAmount: '750.00',
      });

      const res = await request(app)
        .patch('/api/admin/platform-settings')
        .set('Authorization', 'Bearer admin-token')
        .send({ minPayoutAmount: 750 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.minPayoutAmount).toBe('750.00');
    });

    it('should return 400 if minPayoutAmount is negative', async () => {
      mockAuthAs({ id: adminId, role: 'ADMIN' });

      const res = await request(app)
        .patch('/api/admin/platform-settings')
        .set('Authorization', 'Bearer admin-token')
        .send({ minPayoutAmount: -50 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});

