import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { requireAuth, optionalAuth } from '../src/middleware/auth.js';
import { requireRole } from '../src/middleware/role.js';
import { supabase } from '../src/config/supabase.js';
import { prisma } from '../src/database/client.js';
import { UnauthorizedError, ForbiddenError } from '../src/utils/errors.js';

describe('Auth & Role Middleware', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('requireAuth', () => {
    it('should reject with 401 if Authorization header is missing', async () => {
      const req = { headers: {} };
      const res = {};
      const next = vi.fn();

      await requireAuth(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(401);
      expect(error.code).toBe('UNAUTHORIZED');
    });

    it('should reject with 401 if Authorization header is not a Bearer token', async () => {
      const req = { headers: { authorization: 'Basic dXNlcjpwYXNz' } };
      const res = {};
      const next = vi.fn();

      await requireAuth(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should reject with 401 if Supabase returns an error for invalid token', async () => {
      const req = { headers: { authorization: 'Bearer invalid-token' } };
      const res = {};
      const next = vi.fn();

      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'jwt expired' },
      });

      await requireAuth(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
      expect(next.mock.calls[0][0].message).toBe('Authentication token has expired');
      expect(next.mock.calls[0][0].code).toBe('TOKEN_EXPIRED');
    });

    it('should resolve existing database user and attach req.user', async () => {
      const testId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
      const req = { headers: { authorization: 'Bearer valid-token' } };
      const res = {};
      const next = vi.fn();

      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'user@example.com',
            user_metadata: { full_name: 'Existing User' },
          },
        },
        error: null,
      });

      vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce({
        id: testId,
        name: 'Existing User',
        username: 'existing_user',
        role: 'USER',
      });

      await requireAuth(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.user).toEqual({
        id: testId,
        email: 'user@example.com',
        role: 'USER',
        name: 'Existing User',
        username: 'existing_user',
      });
    });

    it('should trigger upsert fallback if user row is not yet in public.users', async () => {
      const testId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
      const req = { headers: { authorization: 'Bearer valid-new-token' } };
      const res = {};
      const next = vi.fn();

      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'newuser@example.com',
            user_metadata: { name: 'New User' },
          },
        },
        error: null,
      });

      vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce(null);
      vi.spyOn(prisma.user, 'upsert').mockResolvedValueOnce({
        id: testId,
        name: 'New User',
        username: null,
        role: 'USER',
      });

      await requireAuth(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(prisma.user.upsert).toHaveBeenCalledWith({
        where: { id: testId },
        create: {
          id: testId,
          name: 'New User',
          role: 'USER',
        },
        update: {},
      });
      expect(req.user.name).toBe('New User');
    });
  });

  describe('optionalAuth', () => {
    it('should set req.user to null and continue if no Authorization header provided', async () => {
      const req = { headers: {} };
      const res = {};
      const next = vi.fn();

      await optionalAuth(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.user).toBeNull();
    });

    it('should attach user if valid token is provided', async () => {
      const testId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
      const req = { headers: { authorization: 'Bearer optional-token' } };
      const res = {};
      const next = vi.fn();

      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: {
          user: {
            id: testId,
            email: 'optional@example.com',
            user_metadata: {},
          },
        },
        error: null,
      });

      vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce({
        id: testId,
        name: 'optional',
        username: null,
        role: 'USER',
      });

      await optionalAuth(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.user.id).toBe(testId);
    });
  });

  describe('requireRole', () => {
    it('should return 401 if req.user is missing', () => {
      const req = {};
      const res = {};
      const next = vi.fn();

      const middleware = requireRole('ORGANIZER');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should allow user if role matches required role', () => {
      const req = { user: { id: '1', role: 'ORGANIZER' } };
      const res = {};
      const next = vi.fn();

      const middleware = requireRole('ORGANIZER');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should reject with 403 if user role is insufficient', () => {
      const req = { user: { id: '1', role: 'USER' } };
      const res = {};
      const next = vi.fn();

      const middleware = requireRole('ORGANIZER');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
      expect(next.mock.calls[0][0].statusCode).toBe(403);
    });

    it('should allow ADMIN to access any role-restricted endpoint', () => {
      const req = { user: { id: '1', role: 'ADMIN' } };
      const res = {};
      const next = vi.fn();

      const middleware = requireRole('ORGANIZER');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should support multiple roles in requirement list', () => {
      const req = { user: { id: '1', role: 'USER' } };
      const res = {};
      const next = vi.fn();

      const middleware = requireRole('ORGANIZER', 'USER');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});
