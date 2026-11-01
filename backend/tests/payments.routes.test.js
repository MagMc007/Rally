import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import * as usersRepoModule from '../src/modules/users/repository.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as paymentService from '../src/modules/payments/service.js';
import * as webhookHandler from '../src/modules/payments/webhook.js';
import { chapaConfig } from '../src/config/chapa.js';
import { UnauthorizedError } from '../src/utils/errors.js';

describe('Payments Routes Integration Tests', () => {
  const userId = '33333333-3333-3333-3333-333333333333';
  const adminId = '11111111-1111-1111-1111-111111111111';
  const orderId = '44444444-4444-4444-4444-444444444444';
  const paymentId = '55555555-5555-5555-5555-555555555555';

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

  describe('POST /api/payments (Initiate Payment)', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app)
        .post('/api/payments')
        .send({ orderId });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 400 if orderId is missing or invalid format', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer' });

      const res = await request(app)
        .post('/api/payments')
        .set('Authorization', 'Bearer valid-buyer-token')
        .send({ orderId: 'not-a-uuid' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 201 and checkout URL on successful payment initiation', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer', email: 'buyer@example.com' });

      vi.spyOn(paymentService, 'initiatePayment').mockResolvedValue({
        paymentId,
        orderId,
        transactionId: 'rally_order_123',
        checkoutUrl: 'https://checkout.chapa.co/pay/mock_url',
        amount: '300.00',
        currency: 'ETB',
        status: 'PENDING',
      });

      const res = await request(app)
        .post('/api/payments')
        .set('Authorization', 'Bearer valid-buyer-token')
        .send({ orderId });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.checkoutUrl).toBe('https://checkout.chapa.co/pay/mock_url');
      expect(res.body.data.status).toBe('PENDING');
      expect(paymentService.initiatePayment).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          orderId,
        })
      );
    });
  });

  describe('GET /api/payments/:id (Payment Status)', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get(`/api/payments/${paymentId}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 if id is not a valid UUID', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer' });

      const res = await request(app)
        .get('/api/payments/invalid-id')
        .set('Authorization', 'Bearer valid-buyer-token');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 200 and payment details for owner', async () => {
      mockAuthAs({ id: userId, role: 'USER', name: 'Buyer' });

      vi.spyOn(paymentService, 'getPaymentById').mockResolvedValue({
        id: paymentId,
        orderId,
        transactionId: 'rally_order_123',
        amount: '300.00',
        status: 'SUCCESS',
        paymentMethod: 'telebirr',
      });

      const res = await request(app)
        .get(`/api/payments/${paymentId}`)
        .set('Authorization', 'Bearer valid-buyer-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('SUCCESS');
      expect(res.body.data.paymentMethod).toBe('telebirr');
    });
  });

  describe('POST /api/payments/webhook (Chapa Webhook Callback)', () => {
    it('should reject requests with invalid or missing HMAC signature', async () => {
      vi.spyOn(webhookHandler, 'handleChapaWebhook').mockRejectedValue(
        new UnauthorizedError('Invalid webhook signature')
      );

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('x-chapa-signature', 'forged-signature')
        .send({ event: 'charge.success', tx_ref: 'rally_123' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 200 and success status on authentic webhook delivery', async () => {
      vi.spyOn(webhookHandler, 'handleChapaWebhook').mockResolvedValue({
        success: true,
        result: {
          processed: true,
          status: 'SUCCESS',
          orderStatus: 'PAID',
        },
      });

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('x-chapa-signature', 'valid-hmac-signature')
        .send({
          event: 'charge.success',
          tx_ref: 'rally_123',
          status: 'success',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('SUCCESS');
      expect(webhookHandler.handleChapaWebhook).toHaveBeenCalled();
    });
  });
});
