import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { supabase } from '../src/config/supabase.js';
import { prisma } from '../src/database/client.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as eventRepository from '../src/modules/events/repository.js';
import {
  setRateLimitTestMode,
  resetAllRateLimiters,
  verifyWebhookIp,
} from '../src/middleware/rateLimit.js';
import { errorHandler } from '../src/middleware/error.js';

describe('Rate Limiting & Webhook IP Allowlist', () => {
  const userA = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'User A',
    username: 'user_a',
    role: 'USER',
    email: 'a@example.com',
  };

  const userB = {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'User B',
    username: 'user_b',
    role: 'USER',
    email: 'b@example.com',
  };

  const organizerUser = {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Organizer User',
    username: 'org_user',
    role: 'ORGANIZER',
    email: 'org@example.com',
  };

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

    vi.spyOn(usersRepository, 'findById').mockResolvedValue(user);
  }

  beforeEach(async () => {
    vi.restoreAllMocks();
    await resetAllRateLimiters();
    setRateLimitTestMode(true);
  });

  afterEach(async () => {
    setRateLimitTestMode(false);
    await resetAllRateLimiters();
  });

  describe('Global IP Limiter & Exemptions', () => {
    it('enforces 300 req / 15 min per IP with Retry-After and RATE_LIMIT_EXCEEDED envelope, while exempting /health and webhooks', async () => {
      vi.spyOn(prisma, '$queryRaw').mockResolvedValue([{ alive: 1 }]);

      for (let i = 0; i < 300; i += 1) {
        const res = await request(app).get('/api/users/me');
        expect(res.status).toBe(401);
      }

      const blockedRes = await request(app).get('/api/users/me');
      expect(blockedRes.status).toBe(429);
      expect(blockedRes.headers['retry-after']).toBeDefined();
      expect(Number(blockedRes.headers['retry-after'])).toBeGreaterThan(0);
      expect(blockedRes.body).toMatchObject({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
        },
      });

      // Health and webhook paths remain exempt from the exhausted global IP limit
      const healthRes = await request(app).get('/health');
      expect(healthRes.status).toBe(200);

      const paymentWebhookRes = await request(app)
        .post('/api/payments/webhook')
        .send({});
      expect(paymentWebhookRes.status).toBe(401);

      const chapaWebhookAliasRes = await request(app)
        .post('/api/webhooks/chapa')
        .send({});
      expect(chapaWebhookAliasRes.status).toBe(401);

      const payoutWebhookRes = await request(app)
        .post('/api/organizers/payouts/webhook')
        .send({});
      expect(payoutWebhookRes.status).toBe(401);

      const payoutWebhookAliasRes = await request(app)
        .post('/api/payouts/webhook')
        .send({});
      expect(payoutWebhookAliasRes.status).toBe(401);
    });
  });

  describe('Public Discovery Limiter', () => {
    it('enforces 50 req / 1 min per IP on GET /api/events', async () => {
      vi.spyOn(eventRepository, 'listPublic').mockResolvedValue({
        events: [],
        total: 0,
      });

      for (let i = 0; i < 50; i += 1) {
        const res = await request(app).get('/api/events');
        expect(res.status).toBe(200);
      }

      const blockedRes = await request(app).get('/api/events');
      expect(blockedRes.status).toBe(429);
      expect(blockedRes.headers['retry-after']).toBeDefined();
      expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('Per-User Route Limiters', () => {
    it('enforces 10 req / 1 min per user on POST /api/orders and isolates users', async () => {
      mockAuthAs(userA);

      for (let i = 0; i < 10; i += 1) {
        const res = await request(app)
          .post('/api/orders')
          .set('Authorization', 'Bearer token-a')
          .send({});
        expect(res.status).toBe(400);
      }

      const blockedA = await request(app)
        .post('/api/orders')
        .set('Authorization', 'Bearer token-a')
        .send({});
      expect(blockedA.status).toBe(429);
      expect(blockedA.headers['retry-after']).toBeDefined();
      expect(blockedA.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

      // Different authenticated user from same IP should not be blocked
      mockAuthAs(userB);
      const allowedB = await request(app)
        .post('/api/orders')
        .set('Authorization', 'Bearer token-b')
        .send({});
      expect(allowedB.status).toBe(400);
    });

    it('enforces 10 req / 1 min per user on POST /api/payments', async () => {
      mockAuthAs(userA);

      for (let i = 0; i < 10; i += 1) {
        const res = await request(app)
          .post('/api/payments')
          .set('Authorization', 'Bearer token-a')
          .send({});
        expect(res.status).toBe(400);
      }

      const blocked = await request(app)
        .post('/api/payments')
        .set('Authorization', 'Bearer token-a')
        .send({});
      expect(blocked.status).toBe(429);
      expect(blocked.headers['retry-after']).toBeDefined();
    });

    it('enforces 120 req / 1 min per organizer on POST /api/tickets/check-in', async () => {
      mockAuthAs(organizerUser);

      for (let i = 0; i < 120; i += 1) {
        const res = await request(app)
          .post('/api/tickets/check-in')
          .set('Authorization', 'Bearer token-org')
          .send({});
        expect(res.status).toBe(400);
      }

      const blocked = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer token-org')
        .send({});
      expect(blocked.status).toBe(429);
      expect(blocked.headers['retry-after']).toBeDefined();
    });

    it('enforces 5 req / 1 hour per user on organizer apply, refunds, and payouts independently', async () => {
      mockAuthAs(userA);

      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post('/api/organizers/apply')
          .set('Authorization', 'Bearer token-a')
          .send({});
        expect(res.status).toBe(400);
      }
      const applyBlocked = await request(app)
        .post('/api/organizers/apply')
        .set('Authorization', 'Bearer token-a')
        .send({});
      expect(applyBlocked.status).toBe(429);

      // Refund limiter has its own bucket so it still allows 5 requests
      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post(`/api/payments/${userA.id}/refund`)
          .set('Authorization', 'Bearer token-a')
          .send({});
        expect(res.status).toBe(400);
      }
      const refundBlocked = await request(app)
        .post(`/api/payments/${userA.id}/refund`)
        .set('Authorization', 'Bearer token-a')
        .send({});
      expect(refundBlocked.status).toBe(429);

      // Payout limiter for organizer also allows 5 requests independently
      mockAuthAs(organizerUser);
      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post('/api/organizers/payouts')
          .set('Authorization', 'Bearer token-org')
          .send({});
        expect(res.status).toBe(400);
      }
      const payoutBlocked = await request(app)
        .post('/api/organizers/payouts')
        .set('Authorization', 'Bearer token-org')
        .send({});
      expect(payoutBlocked.status).toBe(429);
    });
  });

  describe('Auth Limiter', () => {
    it('enforces 20 req / 15 min per IP on POST /api/auth/login', async () => {
      for (let i = 0; i < 20; i += 1) {
        const res = await request(app)
          .post('/api/auth/login')
          .send({});
        expect(res.status).toBe(400);
      }

      const blocked = await request(app)
        .post('/api/auth/login')
        .send({});
      expect(blocked.status).toBe(429);
      expect(blocked.headers['retry-after']).toBeDefined();
      expect(blocked.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('Optional Webhook IP Allowlist', () => {
    it('allows all IPs when CHAPA_WEBHOOK_IPS is empty, and restricts unlisted IPs when configured', async () => {
      const testApp = express();
      testApp.post('/webhook', verifyWebhookIp, (req, res) => {
        res.status(200).json({ ok: true });
      });
      testApp.use(errorHandler);

      const originalList = [...env.chapaWebhookIpsList];
      try {
        env.chapaWebhookIpsList = [];
        const openRes = await request(testApp).post('/webhook');
        expect(openRes.status).toBe(200);

        env.chapaWebhookIpsList = ['203.0.113.10'];
        const deniedRes = await request(testApp).post('/webhook');
        expect(deniedRes.status).toBe(403);
        expect(deniedRes.body.error.code).toBe('FORBIDDEN');

        env.chapaWebhookIpsList = ['127.0.0.1', '::1'];
        const allowedRes = await request(testApp).post('/webhook');
        expect(allowedRes.status).toBe(200);
      } finally {
        env.chapaWebhookIpsList = originalList;
      }
    });
  });
});

