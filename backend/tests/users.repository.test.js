import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usersRepository } from '../src/modules/users/repository.js';
import { prisma } from '../src/database/client.js';

describe('Users Repository', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('findById', () => {
    it('should query prisma.user.findUnique with id', async () => {
      const mockUser = { id: 'u1', name: 'John Doe', role: 'USER' };
      vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce(mockUser);

      const result = await usersRepository.findById('u1');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'u1' },
      });
      expect(result).toEqual(mockUser);
    });

    it('should support passing a custom transaction client', async () => {
      const mockTx = {
        user: {
          findUnique: vi.fn().mockResolvedValueOnce({ id: 'u1' }),
        },
      };

      const result = await usersRepository.findById('u1', mockTx);

      expect(mockTx.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'u1' },
      });
      expect(result).toEqual({ id: 'u1' });
    });
  });

  describe('findByUsername', () => {
    it('should query prisma.user.findUnique with lowercased username', async () => {
      const mockUser = { id: 'u1', username: 'johndoe' };
      vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce(mockUser);

      const result = await usersRepository.findByUsername('JohnDoe');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { username: 'johndoe' },
      });
      expect(result).toEqual(mockUser);
    });

    it('should return null if username is falsy', async () => {
      const result = await usersRepository.findByUsername(null);
      expect(result).toBeNull();
    });
  });

  describe('list', () => {
    it('should list users with pagination, role filter, and case-insensitive search', async () => {
      const mockUsers = [{ id: 'u1', name: 'Alice' }];
      vi.spyOn(prisma.user, 'findMany').mockResolvedValueOnce(mockUsers);
      vi.spyOn(prisma.user, 'count').mockResolvedValueOnce(1);

      const result = await usersRepository.list({
        role: 'ORGANIZER',
        search: 'ali',
        limit: 10,
        offset: 20,
      });

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          role: 'ORGANIZER',
          OR: [
            { name: { contains: 'ali', mode: 'insensitive' } },
            { username: { contains: 'ali', mode: 'insensitive' } },
          ],
        },
        take: 10,
        skip: 20,
        orderBy: { createdAt: 'desc' },
      });
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: {
          role: 'ORGANIZER',
          OR: [
            { name: { contains: 'ali', mode: 'insensitive' } },
            { username: { contains: 'ali', mode: 'insensitive' } },
          ],
        },
      });
      expect(result).toEqual({ users: mockUsers, total: 1 });
    });
  });

  describe('updateProfile', () => {
    it('should update name and lowercase username', async () => {
      const mockUpdated = { id: 'u1', name: 'Bob New', username: 'bobnew' };
      vi.spyOn(prisma.user, 'update').mockResolvedValueOnce(mockUpdated);

      const result = await usersRepository.updateProfile('u1', {
        name: 'Bob New',
        username: 'BobNew',
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: {
          name: 'Bob New',
          username: 'bobnew',
        },
      });
      expect(result).toEqual(mockUpdated);
    });
  });

  describe('updateRole', () => {
    it('should update user role', async () => {
      const mockUpdated = { id: 'u1', role: 'ORGANIZER' };
      vi.spyOn(prisma.user, 'update').mockResolvedValueOnce(mockUpdated);

      const result = await usersRepository.updateRole('u1', 'ORGANIZER');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { role: 'ORGANIZER' },
      });
      expect(result).toEqual(mockUpdated);
    });
  });

  describe('countByRole', () => {
    it('should count users with specified role', async () => {
      vi.spyOn(prisma.user, 'count').mockResolvedValueOnce(3);

      const count = await usersRepository.countByRole('ADMIN');

      expect(prisma.user.count).toHaveBeenCalledWith({
        where: { role: 'ADMIN' },
      });
      expect(count).toBe(3);
    });
  });

  describe('upsertFromAuth', () => {
    it('should upsert user record with initial USER role', async () => {
      const mockUser = { id: 'u1', name: 'Auth User', role: 'USER' };
      vi.spyOn(prisma.user, 'upsert').mockResolvedValueOnce(mockUser);

      const result = await usersRepository.upsertFromAuth({
        id: 'u1',
        name: 'Auth User',
      });

      expect(prisma.user.upsert).toHaveBeenCalledWith({
        where: { id: 'u1' },
        create: {
          id: 'u1',
          name: 'Auth User',
          role: 'USER',
        },
        update: {},
      });
      expect(result).toEqual(mockUser);
    });
  });
});
