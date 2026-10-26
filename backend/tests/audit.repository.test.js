import { describe, it, expect, vi, beforeEach } from 'vitest';
import { auditRepository } from '../src/modules/audit/repository.js';
import { prisma } from '../src/database/client.js';

describe('Audit Repository', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('create', () => {
    it('should create an audit log row using prisma.auditLog.create', async () => {
      const mockCreated = {
        id: 'a1111111-1111-1111-1111-111111111111',
        userId: 'u1111111-1111-1111-1111-111111111111',
        action: 'USER_ROLE_CHANGED',
        entityType: 'USER',
        entityId: 'e1111111-1111-1111-1111-111111111111',
        metadata: { before: { role: 'USER' }, after: { role: 'ADMIN' } },
        ipAddress: '127.0.0.1',
        createdAt: new Date(),
      };

      vi.spyOn(prisma.auditLog, 'create').mockResolvedValueOnce(mockCreated);

      const result = await auditRepository.create({
        userId: 'u1111111-1111-1111-1111-111111111111',
        action: 'USER_ROLE_CHANGED',
        entityType: 'USER',
        entityId: 'e1111111-1111-1111-1111-111111111111',
        metadata: { before: { role: 'USER' }, after: { role: 'ADMIN' } },
        ipAddress: '127.0.0.1',
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          userId: 'u1111111-1111-1111-1111-111111111111',
          action: 'USER_ROLE_CHANGED',
          entityType: 'USER',
          entityId: 'e1111111-1111-1111-1111-111111111111',
          metadata: { before: { role: 'USER' }, after: { role: 'ADMIN' } },
          ipAddress: '127.0.0.1',
        },
      });
      expect(result).toEqual(mockCreated);
    });

    it('should use provided transaction client when supplied', async () => {
      const mockTx = {
        auditLog: {
          create: vi.fn().mockResolvedValueOnce({ id: 'tx-entry' }),
        },
      };

      const result = await auditRepository.create(
        {
          userId: null,
          action: 'ORDER_EXPIRED',
          entityType: 'ORDER',
          entityId: 'o1111111-1111-1111-1111-111111111111',
        },
        mockTx
      );

      expect(mockTx.auditLog.create).toHaveBeenCalledWith({
        data: {
          userId: null,
          action: 'ORDER_EXPIRED',
          entityType: 'ORDER',
          entityId: 'o1111111-1111-1111-1111-111111111111',
          metadata: null,
          ipAddress: null,
        },
      });
      expect(result).toEqual({ id: 'tx-entry' });
    });
  });

  describe('findById', () => {
    it('should retrieve audit log by id including user projection', async () => {
      const mockLog = {
        id: 'log-1',
        action: 'EVENT_PUBLISHED',
        user: { id: 'u1', name: 'Organizer', username: 'org', role: 'ORGANIZER' },
      };

      vi.spyOn(prisma.auditLog, 'findUnique').mockResolvedValueOnce(mockLog);

      const result = await auditRepository.findById('log-1');

      expect(prisma.auditLog.findUnique).toHaveBeenCalledWith({
        where: { id: 'log-1' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              role: true,
            },
          },
        },
      });
      expect(result).toEqual(mockLog);
    });
  });

  describe('list', () => {
    it('should apply filters for entityType, entityId, userId, action, and date range', async () => {
      const mockLogs = [{ id: 'log-1' }];
      vi.spyOn(prisma.auditLog, 'findMany').mockResolvedValueOnce(mockLogs);
      vi.spyOn(prisma.auditLog, 'count').mockResolvedValueOnce(1);

      const fromDate = new Date('2026-01-01');
      const toDate = new Date('2026-01-31');

      const result = await auditRepository.list({
        entityType: 'USER',
        entityId: 'e1',
        userId: 'u1',
        action: 'USER_ROLE_CHANGED',
        from: fromDate,
        to: toDate,
        limit: 10,
        offset: 5,
      });

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: {
          entityType: 'USER',
          entityId: 'e1',
          userId: 'u1',
          action: 'USER_ROLE_CHANGED',
          createdAt: {
            gte: fromDate,
            lte: toDate,
          },
        },
        take: 10,
        skip: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              role: true,
            },
          },
        },
      });

      expect(result).toEqual({ logs: mockLogs, total: 1 });
    });
  });
});
