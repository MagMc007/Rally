import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as notificationService from '../src/modules/notifications/service.js';
import { env } from '../src/config/env.js';

describe('Notifications Routes Integration Tests', () => {
  const adminUser = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Admin User',
    username: 'admin_user',
    email: 'admin@rally.events',
    role: 'ADMIN',
  };

  const regularUser = {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Regular User',
    username: 'regular_user',
    email: 'user@example.com',
    role: 'USER',
  };

  const organizerUser = {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Organizer User',
    username: 'organizer_user',
    email: 'organizer@example.com',
    role: 'ORGANIZER',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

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

  describe('POST /api/notifications/test', () => {
    it('should return 401 Unauthorized when unauthenticated', async () => {
      const res = await request(app)
        .post('/api/notifications/test')
        .send({ to: 'admin@rally.events' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 403 Forbidden when authenticated as regular USER', async () => {
      mockAuthAs(regularUser);

      const res = await request(app)
        .post('/api/notifications/test')
        .set('Authorization', 'Bearer valid-user-token')
        .send({ to: 'user@example.com' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 403 Forbidden when authenticated as ORGANIZER', async () => {
      mockAuthAs(organizerUser);

      const res = await request(app)
        .post('/api/notifications/test')
        .set('Authorization', 'Bearer valid-organizer-token')
        .send({ to: 'organizer@example.com' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 400 Bad Request when email is missing or malformed', async () => {
      mockAuthAs(adminUser);

      const res = await request(app)
        .post('/api/notifications/test')
        .set('Authorization', 'Bearer valid-admin-token')
        .send({ to: 'not-an-email' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 Bad Request when template is unrecognized', async () => {
      mockAuthAs(adminUser);

      const res = await request(app)
        .post('/api/notifications/test')
        .set('Authorization', 'Bearer valid-admin-token')
        .send({ to: 'admin@rally.events', template: 'invalid_template_xyz' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 200 and enqueue test notification when payload is valid and user is ADMIN', async () => {
      mockAuthAs(adminUser);

      const mockEnqueueResult = {
        enqueued: true,
        jobId: 'job-test-777',
        notificationLogId: '55555555-5555-5555-5555-555555555555',
      };
      const enqueueSpy = vi
        .spyOn(notificationService, 'enqueueNotification')
        .mockResolvedValue(mockEnqueueResult);

      const res = await request(app)
        .post('/api/notifications/test')
        .set('Authorization', 'Bearer valid-admin-token')
        .send({
          to: 'admin@rally.events',
          template: 'organizer_approved',
          data: { userName: 'Test Admin', dashboardUrl: 'https://rally.events/dashboard' },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Test notification enqueued successfully');
      expect(res.body.data).toEqual({
        jobId: 'job-test-777',
        notificationLogId: '55555555-5555-5555-5555-555555555555',
        recipient: 'admin@rally.events',
        template: 'organizer_approved',
      });
      expect(enqueueSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'admin@rally.events',
          template: 'organizer_approved',
          type: 'TEST_NOTIFICATION',
          userId: adminUser.id,
        })
      );
    });

    it('should return 403 Forbidden when called in production environment', async () => {
      mockAuthAs(adminUser);

      const originalNodeEnv = env.NODE_ENV;
      env.NODE_ENV = 'production';

      try {
        const res = await request(app)
          .post('/api/notifications/test')
          .set('Authorization', 'Bearer valid-admin-token')
          .send({ to: 'admin@rally.events' });

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('FORBIDDEN');
        expect(res.body.error.message).toContain('disabled in production');
      } finally {
        env.NODE_ENV = originalNodeEnv;
      }
    });
  });
});
