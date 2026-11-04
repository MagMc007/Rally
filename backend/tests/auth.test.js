import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { authService } from '../src/modules/auth/service.js';
import { usersRepository } from '../src/modules/users/repository.js';
import { supabase } from '../src/config/supabase.js';
import { NotFoundError } from '../src/utils/errors.js';

describe('Auth Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('authService.getCurrentUser', () => {
    it('should throw NotFoundError if authContext is invalid', async () => {
      await expect(authService.getCurrentUser(null)).rejects.toThrow(NotFoundError);
      await expect(authService.getCurrentUser({})).rejects.toThrow(NotFoundError);
    });

    it('should return existing user profile with authContext email', async () => {
      const mockUser = {
        id: 'u1',
        name: 'Jane Doe',
        username: 'janedoe',
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      };

      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(mockUser);

      const result = await authService.getCurrentUser({
        id: 'u1',
        email: 'jane@example.com',
      });

      expect(usersRepository.findById).toHaveBeenCalledWith('u1', undefined);
      expect(result).toEqual({
        id: 'u1',
        email: 'jane@example.com',
        name: 'Jane Doe',
        username: 'janedoe',
        role: 'USER',
        createdAt: mockUser.createdAt,
        updatedAt: mockUser.updatedAt,
      });
    });

    it('should fallback to upsertFromAuth if user not in db', async () => {
      const mockCreated = {
        id: 'u2',
        name: 'Fallback Name',
        username: null,
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      };

      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(null);
      vi.spyOn(usersRepository, 'upsertFromAuth').mockResolvedValueOnce(mockCreated);

      const result = await authService.getCurrentUser({
        id: 'u2',
        email: 'fallback@example.com',
        name: 'Fallback Name',
      });

      expect(usersRepository.upsertFromAuth).toHaveBeenCalledWith(
        {
          id: 'u2',
          name: 'Fallback Name',
          role: 'USER',
        },
        undefined
      );
      expect(result.id).toBe('u2');
      expect(result.name).toBe('Fallback Name');
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 200 with current user data when authenticated', async () => {
      const testId = '44444444-4444-4444-4444-444444444444';

      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'auth.me@example.com',
            user_metadata: { full_name: 'Auth Me User' },
          },
        },
        error: null,
      });

      vi.spyOn(usersRepository, 'findById').mockResolvedValue({
        id: testId,
        name: 'Auth Me User',
        username: 'authmeuser',
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer valid-jwt-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: testId,
        email: 'auth.me@example.com',
        name: 'Auth Me User',
        username: 'authmeuser',
        role: 'USER',
      });
    });
    it('should return 200 with current user data when authenticated via access_token cookie', async () => {
      const testId = '55555555-5555-5555-5555-555555555555';

      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'cookie.user@example.com',
            user_metadata: { full_name: 'Cookie User' },
          },
        },
        error: null,
      });

      vi.spyOn(usersRepository, 'findById').mockResolvedValue({
        id: testId,
        name: 'Cookie User',
        username: 'cookieuser',
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', ['access_token=cookie-jwt-token']);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: testId,
        email: 'cookie.user@example.com',
        name: 'Cookie User',
        username: 'cookieuser',
        role: 'USER',
      });
    });
  });

  describe('POST /api/auth/session', () => {
    it('should return 400 if accessToken is missing', async () => {
      const res = await request(app).post('/api/auth/session').send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should set httpOnly cookies for access_token and refresh_token', async () => {
      const res = await request(app)
        .post('/api/auth/session')
        .send({
          accessToken: 'test-access-token',
          refreshToken: 'test-refresh-token',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Session cookie set');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);
      expect(cookies.every((c) => c.includes('HttpOnly'))).toBe(true);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should clear access_token and refresh_token cookies', async () => {
      const res = await request(app).post('/api/auth/logout');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Logged out successfully');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith('access_token=;'))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refresh_token=;'))).toBe(true);
    });
  });
});
