import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import { usersRepository } from '../src/modules/users/repository.js';
import { audit } from '../src/modules/audit/service.js';

describe('Users Routes Integration Tests', () => {
  const adminId = '11111111-1111-1111-1111-111111111111';
  const organizerId = '22222222-2222-2222-2222-222222222222';
  const userId = '33333333-3333-3333-3333-333333333333';
  const otherUserId = '44444444-4444-4444-4444-444444444444';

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
      if (id === otherUserId) {
        return {
          id: otherUserId,
          name: 'Other User',
          username: 'other_user',
          role: 'USER',
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-01'),
        };
      }
      return null;
    });
  }

  describe('GET /api/users/me', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/users/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 200 with own profile including email', async () => {
      mockAuthAs({
        id: userId,
        name: 'Regular User',
        username: 'regular_user',
        role: 'USER',
        email: 'user@example.com',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      });

      const res = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer valid-user-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: userId,
        email: 'user@example.com',
        name: 'Regular User',
        username: 'regular_user',
        role: 'USER',
      });
    });
  });

  describe('PATCH /api/users/me', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app)
        .patch('/api/users/me')
        .send({ name: 'New Name' });

      expect(res.status).toBe(401);
    });

    it('should return 400 if validation fails (e.g. invalid username regex)', async () => {
      mockAuthAs({
        id: userId,
        name: 'Regular User',
        username: 'regular_user',
        role: 'USER',
      });

      const res = await request(app)
        .patch('/api/users/me')
        .set('Authorization', 'Bearer valid-user-token')
        .send({ username: 'invalid-user!' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 409 if username is already taken by another user', async () => {
      mockAuthAs({
        id: userId,
        name: 'Regular User',
        username: 'regular_user',
        role: 'USER',
      });

      vi.spyOn(usersRepository, 'findByUsername').mockResolvedValueOnce({
        id: otherUserId,
        username: 'taken_username',
      });

      const res = await request(app)
        .patch('/api/users/me')
        .set('Authorization', 'Bearer valid-user-token')
        .send({ username: 'taken_username' });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('should return 200 on successful profile update', async () => {
      mockAuthAs({
        id: userId,
        name: 'Regular User',
        username: 'regular_user',
        role: 'USER',
        email: 'user@example.com',
      });

      vi.spyOn(usersRepository, 'findByUsername').mockResolvedValueOnce(null);
      vi.spyOn(usersRepository, 'updateProfile').mockResolvedValueOnce({
        id: userId,
        name: 'Updated Name',
        username: 'new_handle',
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app)
        .patch('/api/users/me')
        .set('Authorization', 'Bearer valid-user-token')
        .send({ name: 'Updated Name', username: 'new_handle' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: userId,
        name: 'Updated Name',
        username: 'new_handle',
        role: 'USER',
      });
    });
  });

  describe('GET /api/users/:id', () => {
    it('should return 400 if user ID is not a valid UUID', async () => {
      const res = await request(app).get('/api/users/not-a-valid-uuid');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 if user not found', async () => {
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(null);

      const res = await request(app).get(`/api/users/${otherUserId}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 200 with public profile and never leak email', async () => {
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: otherUserId,
        name: 'Public Person',
        username: 'public_person',
        role: 'ORGANIZER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app).get(`/api/users/${otherUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({
        id: otherUserId,
        name: 'Public Person',
        username: 'public_person',
        role: 'ORGANIZER',
        createdAt: expect.any(String),
      });
      expect(res.body.data.email).toBeUndefined();
    });
  });

  describe('GET /api/users', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/users');

      expect(res.status).toBe(401);
    });

    it('should return 403 if authenticated as non-admin (USER)', async () => {
      mockAuthAs({
        id: userId,
        role: 'USER',
      });

      const res = await request(app)
        .get('/api/users')
        .set('Authorization', 'Bearer user-token');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 403 if authenticated as non-admin (ORGANIZER)', async () => {
      mockAuthAs({
        id: organizerId,
        role: 'ORGANIZER',
      });

      const res = await request(app)
        .get('/api/users')
        .set('Authorization', 'Bearer organizer-token');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should return 200 with paginated user list when authenticated as ADMIN', async () => {
      mockAuthAs({
        id: adminId,
        role: 'ADMIN',
      });

      vi.spyOn(usersRepository, 'list').mockResolvedValueOnce({
        users: [
          {
            id: adminId,
            name: 'Admin',
            username: 'admin',
            role: 'ADMIN',
            createdAt: new Date('2026-01-01'),
            updatedAt: new Date('2026-01-01'),
          },
          {
            id: userId,
            name: 'User',
            username: 'user',
            role: 'USER',
            createdAt: new Date('2026-01-01'),
            updatedAt: new Date('2026-01-01'),
          },
        ],
        total: 2,
      });

      const res = await request(app)
        .get('/api/users?page=1&limit=10')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta).toMatchObject({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
      });
    });
  });

  describe('PATCH /api/users/:id/role', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app)
        .patch(`/api/users/${userId}/role`)
        .send({ role: 'ORGANIZER' });

      expect(res.status).toBe(401);
    });

    it('should return 403 if caller is not an ADMIN', async () => {
      mockAuthAs({
        id: userId,
        role: 'USER',
      });

      const res = await request(app)
        .patch(`/api/users/${otherUserId}/role`)
        .set('Authorization', 'Bearer user-token')
        .send({ role: 'ORGANIZER' });

      expect(res.status).toBe(403);
    });

    it('should return 409 if demoting the last remaining administrator', async () => {
      mockAuthAs({
        id: adminId,
        role: 'ADMIN',
      });

      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: adminId,
        role: 'ADMIN',
      });
      vi.spyOn(usersRepository, 'countByRole').mockResolvedValueOnce(1);

      const res = await request(app)
        .patch(`/api/users/${adminId}/role`)
        .set('Authorization', 'Bearer admin-token')
        .send({ role: 'USER' });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
      expect(res.body.error.message).toContain('last remaining administrator');
    });

    it('should return 200 when ADMIN successfully changes a user role', async () => {
      mockAuthAs({
        id: adminId,
        role: 'ADMIN',
      });

      vi.spyOn(audit, 'log').mockResolvedValueOnce();

      vi.spyOn(usersRepository, 'updateRole').mockResolvedValueOnce({
        id: otherUserId,
        name: 'Other User',
        username: 'other_user',
        role: 'ORGANIZER',
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app)
        .patch(`/api/users/${otherUserId}/role`)
        .set('Authorization', 'Bearer admin-token')
        .send({ role: 'ORGANIZER' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: otherUserId,
        role: 'ORGANIZER',
      });
    });
  });
});
