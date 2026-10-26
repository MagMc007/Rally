import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import { audit } from '../src/modules/audit/service.js';
import { auditRepository } from '../src/modules/audit/repository.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../src/modules/audit/constants.js';
import { prisma, withTransaction } from '../src/database/client.js';

describe('Audit Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('log - Transactional Mode', () => {
    it('should delegate to auditRepository.create with the provided transaction client', async () => {
      const mockTx = { id: 'mock-tx' };
      const mockCreated = {
        id: crypto.randomUUID(),
        action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
      };

      const createSpy = vi.spyOn(auditRepository, 'create').mockResolvedValueOnce(mockCreated);

      const result = await audit.log(
        {
          userId: 'u1',
          action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
          entityType: AUDIT_ENTITIES.USER,
          entityId: 'e1',
          metadata: { before: { role: 'USER' }, after: { role: 'ADMIN' } },
          ip: '127.0.0.1',
        },
        mockTx
      );

      expect(createSpy).toHaveBeenCalledWith(
        {
          userId: 'u1',
          action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
          entityType: AUDIT_ENTITIES.USER,
          entityId: 'e1',
          metadata: { before: { role: 'USER' }, after: { role: 'ADMIN' } },
          ipAddress: '127.0.0.1',
        },
        mockTx
      );
      expect(result).toEqual(mockCreated);
    });

    it('should bubble repository errors up when running inside a transaction to trigger rollback', async () => {
      const mockTx = { id: 'mock-tx' };
      vi.spyOn(auditRepository, 'create').mockRejectedValueOnce(
        new Error('Transaction write conflict')
      );

      await expect(
        audit.log(
          {
            userId: 'u1',
            action: AUDIT_ACTIONS.ORDER_CREATED,
            entityType: AUDIT_ENTITIES.ORDER,
            entityId: 'o1',
          },
          mockTx
        )
      ).rejects.toThrow('Transaction write conflict');
    });
  });

  describe('log - Standalone Mode', () => {
    it('should persist audit log via auditRepository when tx is omitted', async () => {
      const mockCreated = {
        id: crypto.randomUUID(),
        action: AUDIT_ACTIONS.EVENT_CREATED,
      };

      const createSpy = vi.spyOn(auditRepository, 'create').mockResolvedValueOnce(mockCreated);

      const result = await audit.log({
        userId: 'u1',
        action: AUDIT_ACTIONS.EVENT_CREATED,
        entityType: AUDIT_ENTITIES.EVENT,
        entityId: 'ev-1',
        ip: '192.168.1.100',
      });

      expect(createSpy).toHaveBeenCalledWith({
        userId: 'u1',
        action: AUDIT_ACTIONS.EVENT_CREATED,
        entityType: AUDIT_ENTITIES.EVENT,
        entityId: 'ev-1',
        metadata: null,
        ipAddress: '192.168.1.100',
      });
      expect(result).toEqual(mockCreated);
    });

    it('should catch repository errors, log them, and return null without aborting caller flow', async () => {
      vi.spyOn(auditRepository, 'create').mockRejectedValueOnce(
        new Error('Database connectivity error')
      );

      const result = await audit.log({
        userId: 'u1',
        action: AUDIT_ACTIONS.USER_PROFILE_UPDATED,
        entityType: AUDIT_ENTITIES.USER,
        entityId: 'u1',
      });

      expect(result).toBeNull();
    });
  });

  describe('Database Transaction Atomicity & Rollback Integration', () => {
    it('should atomically rollback audit log entries if the outer transaction rolls back', async () => {
      const testEntityId = crypto.randomUUID();

      await expect(
        withTransaction(async (tx) => {
          await audit.log(
            {
              userId: null,
              action: AUDIT_ACTIONS.ORDER_CANCELLED,
              entityType: AUDIT_ENTITIES.ORDER,
              entityId: testEntityId,
              metadata: { reason: 'Intentional rollback test' },
              ip: '127.0.0.1',
            },
            tx
          );

          // Force an intentional abort
          throw new Error('Rollback Triggered');
        })
      ).rejects.toThrow('Rollback Triggered');

      // Verify row does not exist in Postgres
      const persisted = await prisma.auditLog.findFirst({
        where: { entityId: testEntityId },
      });

      expect(persisted).toBeNull();
    });

    it('should successfully commit audit log entries when transaction completes', async () => {
      const testEntityId = crypto.randomUUID();
      let createdLogId = null;

      await withTransaction(async (tx) => {
        const entry = await audit.log(
          {
            userId: null,
            action: AUDIT_ACTIONS.ORDER_CREATED,
            entityType: AUDIT_ENTITIES.ORDER,
            entityId: testEntityId,
            metadata: { note: 'Commit verification' },
            ip: '127.0.0.1',
          },
          tx
        );
        createdLogId = entry.id;
      });

      expect(createdLogId).toBeDefined();

      const persisted = await prisma.auditLog.findUnique({
        where: { id: createdLogId },
      });

      expect(persisted).not.toBeNull();
      expect(persisted.entityId).toBe(testEntityId);
      expect(persisted.action).toBe(AUDIT_ACTIONS.ORDER_CREATED);

      // Clean up after test
      await prisma.auditLog.delete({ where: { id: createdLogId } });
    });
  });

  describe('Query Delegators', () => {
    it('should delegate getById to repository.findById', async () => {
      const mockLog = { id: 'log-123' };
      vi.spyOn(auditRepository, 'findById').mockResolvedValueOnce(mockLog);

      const result = await audit.getById('log-123');
      expect(result).toEqual(mockLog);
    });

    it('should delegate listLogs to repository.list', async () => {
      const mockResult = { logs: [], total: 0 };
      vi.spyOn(auditRepository, 'list').mockResolvedValueOnce(mockResult);

      const result = await audit.listLogs({ entityType: 'USER' });
      expect(result).toEqual(mockResult);
    });
  });
});
