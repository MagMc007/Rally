import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as organizerService from '../src/modules/organizer/service.js';
import { chapaConfig } from '../src/config/chapa.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../src/utils/errors.js';

describe('Organizer Payout Routes Integration Tests', () => {
  const organizerId = '11111111-1111-1111-1111-111111111111';
  const userId = '22222222-2222-2222-2222-222222222222';
  const payoutId = '33333333-3333-3333-3333-333333333333';
  const webhookSecret = 'test-payout-secret';

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(chapaConfig, 'webhookSecret', 'get').mockReturnValue(webhookSecret);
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

  describe('GET /api/organizers/payouts/balance', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/organizers/payouts/balance');
      expect(res.status).toBe(401);
    });

    it('should return 403 if authenticated user is not an ORGANIZER', async () => {
      mockAuthAs({ id: userId, role: 'USER' });

      const res = await request(app)
        .get('/api/organizers/payouts/balance')
        .set('Authorization', 'Bearer user-token');

      expect(res.status).toBe(403);
    });

    it('should return 200 with available balance metrics for organizer', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      vi.spyOn(organizerService, 'getPayoutBalance').mockResolvedValueOnce({
        completedNetSales: '10000.00',
        refundsDeducted: '500.00',
        totalPayoutsDeducted: '2000.00',
        availableBalance: '7500.00',
        minPayoutAmount: '500.00',
        activePayoutsCount: 2,
        canWithdraw: true,
      });

      const res = await request(app)
        .get('/api/organizers/payouts/balance')
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.availableBalance).toBe('7500.00');
      expect(res.body.data.canWithdraw).toBe(true);
    });
  });

  describe('POST /api/organizers/payouts', () => {
    const validPayload = {
      amount: '1200.00',
      bankCode: 'cbe',
      bankName: 'Commercial Bank of Ethiopia',
      accountNumber: '100012345678',
      accountName: 'Abebe Bikila',
    };

    it('should return 400 if validation fails on missing fields', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      const res = await request(app)
        .post('/api/organizers/payouts')
        .set('Authorization', 'Bearer org-token')
        .send({ amount: -100 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 409 if requested amount exceeds balance', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });
      vi.spyOn(organizerService, 'orderPayout').mockRejectedValueOnce(
        new ConflictError('Insufficient available payout balance', 'INSUFFICIENT_FUNDS')
      );

      const res = await request(app)
        .post('/api/organizers/payouts')
        .set('Authorization', 'Bearer org-token')
        .send(validPayload);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INSUFFICIENT_FUNDS');
    });

    it('should return 201 with created payout record on success', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      const mockPayout = {
        id: payoutId,
        organizerId,
        amount: '1200.00',
        status: 'COMPLETED',
        payoutReference: 'PO-20261109-1234',
        bankName: 'Commercial Bank of Ethiopia',
        accountNumber: '100012345678',
        accountName: 'Abebe Bikila',
      };
      vi.spyOn(organizerService, 'orderPayout').mockResolvedValueOnce(mockPayout);

      const res = await request(app)
        .post('/api/organizers/payouts')
        .set('Authorization', 'Bearer org-token')
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(payoutId);
      expect(res.body.data.status).toBe('COMPLETED');
    });
  });

  describe('GET /api/organizers/payouts', () => {
    it('should return 200 with paginated payouts list', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      vi.spyOn(organizerService, 'listOrganizerPayouts').mockResolvedValueOnce({
        payouts: [{ id: payoutId, amount: '1200.00', status: 'COMPLETED' }],
        meta: { total: 1, page: 1, limit: 20 },
      });

      const res = await request(app)
        .get('/api/organizers/payouts')
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/organizers/payouts/:id', () => {
    it('should return 200 with payout details when authorized', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      vi.spyOn(organizerService, 'getOrganizerPayoutDetail').mockResolvedValueOnce({
        id: payoutId,
        organizerId,
        amount: '1200.00',
        status: 'COMPLETED',
      });

      const res = await request(app)
        .get(`/api/organizers/payouts/${payoutId}`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(payoutId);
    });

    it('should return 403 Forbidden if accessing another organizer payout', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      vi.spyOn(organizerService, 'getOrganizerPayoutDetail').mockRejectedValueOnce(
        new ForbiddenError('You do not have permission to view this payout')
      );

      const res = await request(app)
        .get(`/api/organizers/payouts/${payoutId}`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(403);
    });

    it('should return 404 NotFoundError if payout does not exist', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      vi.spyOn(organizerService, 'getOrganizerPayoutDetail').mockRejectedValueOnce(
        new NotFoundError('Payout record not found')
      );

      const res = await request(app)
        .get('/api/organizers/payouts/non-existent')
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/organizers/payouts/:id/verify', () => {
    it('should return 200 with re-verified payout status', async () => {
      mockAuthAs({ id: organizerId, role: 'ORGANIZER' });

      vi.spyOn(organizerService, 'getOrganizerPayoutDetail').mockResolvedValueOnce({ id: payoutId });
      vi.spyOn(organizerService, 'verifyPayoutStatus').mockResolvedValueOnce({
        id: payoutId,
        status: 'COMPLETED',
      });

      const res = await request(app)
        .post(`/api/organizers/payouts/${payoutId}/verify`)
        .set('Authorization', 'Bearer org-token');

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('COMPLETED');
    });
  });

  describe('POST /api/organizers/payouts/webhook', () => {
    it('should return 401 when signature is invalid or missing', async () => {
      const res = await request(app)
        .post('/api/organizers/payouts/webhook')
        .send({ reference: 'PO-123' });

      expect(res.status).toBe(401);
    });

    it('should return 200 when webhook payload has valid signature', async () => {
      const payload = { reference: 'PO-VALID-REF', event: 'transfer.success' };
      const rawPayload = JSON.stringify(payload);
      const signature = crypto
        .createHmac('sha256', webhookSecret)
        .update(Buffer.from(rawPayload, 'utf8'))
        .digest('hex');

      vi.spyOn(organizerService, 'processPayoutWebhook').mockResolvedValueOnce({
        status: 'COMPLETED',
        payout: { id: payoutId, status: 'COMPLETED' },
      });

      const res = await request(app)
        .post('/api/organizers/payouts/webhook')
        .set('x-chapa-signature', signature)
        .set('Content-Type', 'application/json')
        .send(rawPayload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});

