import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usersService } from '../src/modules/users/service.js';
import { usersRepository } from '../src/modules/users/repository.js';
import { audit } from '../src/modules/audit/service.js';
import { NotFoundError, ConflictError } from '../src/utils/errors.js';

describe('Users Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('getOwnProfile', () => {
    it('should return user profile with authenticated email', async () => {
      const mockUser = {
        id: 'u1',
        name: 'Alice',
        username: 'alice',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(mockUser);

      const profile = await usersService.getOwnProfile('u1', 'alice@example.com');

      expect(profile).toEqual({
        id: 'u1',
        email: 'alice@example.com',
        name: 'Alice',
        username: 'alice',
        role: 'USER',
        createdAt: mockUser.createdAt,
        updatedAt: mockUser.updatedAt,
      });
    });

    it('should throw NotFoundError if user not found in repository', async () => {
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(null);

      await expect(usersService.getOwnProfile('unknown', 'test@example.com')).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('updateOwnProfile', () => {
    it('should throw ConflictError if requested username is already taken by another user', async () => {
      vi.spyOn(usersRepository, 'findByUsername').mockResolvedValueOnce({
        id: 'other-user',
        username: 'taken_name',
      });

      await expect(
        usersService.updateOwnProfile('u1', 'alice@example.com', {
          username: 'taken_name',
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should allow user to keep their own current username', async () => {
      vi.spyOn(usersRepository, 'findByUsername').mockResolvedValueOnce({
        id: 'u1',
        username: 'alice',
      });
      vi.spyOn(usersRepository, 'updateProfile').mockResolvedValueOnce({
        id: 'u1',
        name: 'Alice Updated',
        username: 'alice',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const updated = await usersService.updateOwnProfile('u1', 'alice@example.com', {
        name: 'Alice Updated',
        username: 'alice',
      });

      expect(updated.name).toBe('Alice Updated');
    });
  });

  describe('getPublicProfile', () => {
    it('should return public projection without email', async () => {
      const mockUser = {
        id: 'u1',
        name: 'Bob',
        username: 'bob',
        role: 'ORGANIZER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(mockUser);

      const result = await usersService.getPublicProfile('u1');

      expect(result).toEqual({
        id: 'u1',
        name: 'Bob',
        username: 'bob',
        role: 'ORGANIZER',
        createdAt: mockUser.createdAt,
      });
      expect(result.email).toBeUndefined();
    });

    it('should throw NotFoundError if user not found', async () => {
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(null);

      await expect(usersService.getPublicProfile('missing-id')).rejects.toThrow(NotFoundError);
    });
  });

  describe('listUsers', () => {
    it('should return paginated user list and metadata', async () => {
      const mockUsers = [
        {
          id: 'u1',
          name: 'User One',
          username: 'user1',
          role: 'USER',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      vi.spyOn(usersRepository, 'list').mockResolvedValueOnce({
        users: mockUsers,
        total: 1,
      });

      const result = await usersService.listUsers({ page: 1, limit: 10 });

      expect(result.users).toHaveLength(1);
      expect(result.meta).toMatchObject({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
    });
  });

  describe('updateUserRole', () => {
    it('should throw ConflictError if demoting the last remaining administrator', async () => {
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: 'admin-1',
        name: 'Sole Admin',
        role: 'ADMIN',
      });
      vi.spyOn(usersRepository, 'countByRole').mockResolvedValueOnce(1);

      await expect(
        usersService.updateUserRole('admin-1', 'admin-1', 'USER')
      ).rejects.toThrow(ConflictError);
    });

    it('should allow demoting an administrator if multiple administrators exist', async () => {
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: 'admin-2',
        name: 'Admin Two',
        role: 'ADMIN',
      });
      vi.spyOn(usersRepository, 'countByRole').mockResolvedValueOnce(2);
      vi.spyOn(usersRepository, 'updateRole').mockResolvedValueOnce({
        id: 'admin-2',
        name: 'Admin Two',
        username: 'admin2',
        role: 'ORGANIZER',
        updatedAt: new Date(),
      });
      const auditSpy = vi.spyOn(audit, 'log').mockResolvedValueOnce();

      const result = await usersService.updateUserRole('admin-1', 'admin-2', 'ORGANIZER', '127.0.0.1');

      expect(result.role).toBe('ORGANIZER');
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'admin-1',
          action: 'USER_ROLE_CHANGED',
          entityId: 'admin-2',
          metadata: {
            before: { role: 'ADMIN' },
            after: { role: 'ORGANIZER' },
          },
        }),
        expect.anything()
      );
    });

    it('should throw NotFoundError if target user is not found', async () => {
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce(null);

      await expect(
        usersService.updateUserRole('admin-1', 'missing-user', 'ORGANIZER')
      ).rejects.toThrow(NotFoundError);
    });
  });
});
