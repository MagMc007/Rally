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

    it('should return 401 with TOKEN_EXPIRED code if access token is expired', async () => {
      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'JWT expired: token has expired' },
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', ['access_token=expired-token']);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('TOKEN_EXPIRED');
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
  describe('POST /api/auth/signup', () => {
    it('should return 400 if validation fails (e.g. password too short, invalid email)', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ email: 'not-an-email', password: '123' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 409 if Supabase reports user already registered', async () => {
      vi.spyOn(supabase.auth, 'signUp').mockResolvedValueOnce({
        data: { user: null, session: null },
        error: { message: 'User already registered' },
      });

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          email: 'duplicate@example.com',
          password: 'password123',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('should successfully register user, set cookies, and return 201 when session is returned', async () => {
      const mockAuthUser = {
        id: '11111111-1111-1111-1111-111111111111',
        email: 'newuser@example.com',
        user_metadata: { name: 'New User', phone: '+1234567890' },
      };

      vi.spyOn(supabase.auth, 'signUp').mockResolvedValueOnce({
        data: {
          user: mockAuthUser,
          session: {
            access_token: 'new-jwt-access-token',
            refresh_token: 'new-jwt-refresh-token',
          },
        },
        error: null,
      });

      vi.spyOn(usersRepository, 'upsertFromAuth').mockResolvedValueOnce({
        id: mockAuthUser.id,
        name: 'New User',
        username: null,
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      });

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          email: 'newuser@example.com',
          password: 'password123',
          name: 'New User',
          phone: '+1234567890',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('newuser@example.com');
      expect(res.body.data.user.phone).toBe('+1234567890');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);
    });

    it('should return 201 without cookies if session is null (email confirmation required)', async () => {
      const mockAuthUser = {
        id: '22222222-2222-2222-2222-222222222222',
        email: 'confirm@example.com',
        user_metadata: { name: 'Confirm User' },
      };

      vi.spyOn(supabase.auth, 'signUp').mockResolvedValueOnce({
        data: {
          user: mockAuthUser,
          session: null,
        },
        error: null,
      });

      vi.spyOn(usersRepository, 'upsertFromAuth').mockResolvedValueOnce({
        id: mockAuthUser.id,
        name: 'Confirm User',
        username: null,
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      });

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          email: 'confirm@example.com',
          password: 'password123',
          name: 'Confirm User',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('verify your email');
      expect(res.headers['set-cookie']).toBeUndefined();
    });
  });

  describe('POST /api/auth/login', () => {
    it('should return 400 if validation fails', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'bad-email' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 401 if credentials are invalid', async () => {
      vi.spyOn(supabase.auth, 'signInWithPassword').mockResolvedValueOnce({
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials' },
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: 'wrongpassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 200, set cookies, and return user profile on valid login', async () => {
      const testId = '33333333-3333-3333-3333-333333333333';

      vi.spyOn(supabase.auth, 'signInWithPassword').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'valid@example.com',
            user_metadata: { full_name: 'Valid User' },
          },
          session: {
            access_token: 'valid-login-access-token',
            refresh_token: 'valid-login-refresh-token',
          },
        },
        error: null,
      });

      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: testId,
        name: 'Valid User',
        username: 'validuser',
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'valid@example.com',
          password: 'correctpassword',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('valid@example.com');
      expect(res.body.data.user.name).toBe('Valid User');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);
      expect(cookies.every((c) => c.includes('HttpOnly'))).toBe(true);
    });
  });
  describe('POST /api/auth/refresh', () => {
    it('should return 401 if refresh_token is missing from cookies and body', async () => {
      const res = await request(app).post('/api/auth/refresh');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 and clear cookies if Supabase rejects the refresh token', async () => {
      vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValueOnce({
        data: { user: null, session: null },
        error: { message: 'Invalid refresh token' },
      });

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', ['refresh_token=invalid-refresh-token']);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith('access_token=;'))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refresh_token=;'))).toBe(true);
    });

    it('should successfully refresh session with rotated tokens via cookie', async () => {
      const testId = '44444444-4444-4444-4444-444444444444';

      vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'refreshed@example.com',
            user_metadata: { name: 'Refreshed User' },
          },
          session: {
            access_token: 'new-rotated-access-token',
            refresh_token: 'new-rotated-refresh-token',
          },
        },
        error: null,
      });

      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: testId,
        name: 'Refreshed User',
        username: 'refresheduser',
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', ['refresh_token=old-valid-refresh-token']);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('refreshed@example.com');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith('access_token=new-rotated-access-token'))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refresh_token=new-rotated-refresh-token'))).toBe(true);
      expect(cookies.every((c) => c.includes('HttpOnly'))).toBe(true);
    });

    it('should accept refresh token from body as fallback', async () => {
      const testId = '55555555-5555-5555-5555-555555555555';

      vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'fallback@example.com',
            user_metadata: { name: 'Fallback User' },
          },
          session: {
            access_token: 'body-rotated-access-token',
            refresh_token: 'body-rotated-refresh-token',
          },
        },
        error: null,
      });

      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: testId,
        name: 'Fallback User',
        username: 'fallbackuser',
        role: 'USER',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'body-refresh-token' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('fallback@example.com');
    });
  });
});
