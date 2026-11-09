import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import * as adminService from '../src/modules/admin/service.js';
import * as adminRepository from '../src/modules/admin/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import { NotFoundError, ValidationError } from '../src/utils/errors.js';

describe('Admin Payout Surveillance Domain Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('listPlatformPayouts', () => {
    it('should query repository, format decimal amounts and return pagination meta', async () => {
      vi.spyOn(adminRepository, 'listAllPlatformPayouts').mockResolvedValueOnce({
        total: 1,
        page: 1,
        limit: 20,
        payouts: [
          {
            id: 'p-1',
            organizerId: 'org-1',
            amount: new Prisma.Decimal('1500.00'),
            status: 'COMPLETED',
            bankName: 'Commercial Bank of Ethiopia',
            accountNumber: '100012345678',
            accountName: 'John Doe',
            payoutReference: 'PO-1234',
            organizer: {
              id: 'org-1',
              name: 'John Organizer',
              username: 'johno',
              organizerVerification: { businessName: 'John Events' },
            },
          },
        ],
      });

      const result = await adminService.listPlatformPayouts({ page: 1, limit: 20 });

      expect(result.payouts).toHaveLength(1);
      expect(result.payouts[0].amount).toBe('1500.00');
      expect(result.payouts[0].organizer.businessName).toBe('John Events');
      expect(result.meta.total).toBe(1);
    });
  });

  describe('getPlatformPayoutDetail', () => {
    it('should return formatted payout detail if found', async () => {
      vi.spyOn(adminRepository, 'findPlatformPayoutById').mockResolvedValueOnce({
        id: 'p-detail',
        amount: new Prisma.Decimal('2500.50'),
        status: 'PROCESSING',
        bankName: 'Dashen Bank',
        accountNumber: '50001234',
        accountName: 'Jane Doe',
        payoutReference: 'PO-9999',
      });

      const result = await adminService.getPlatformPayoutDetail('p-detail');

      expect(result.id).toBe('p-detail');
      expect(result.amount).toBe('2500.50');
      expect(result.bankName).toBe('Dashen Bank');
    });

    it('should throw 404 NotFoundError if payout record is not found', async () => {
      vi.spyOn(adminRepository, 'findPlatformPayoutById').mockResolvedValueOnce(null);

      await expect(adminService.getPlatformPayoutDetail('not-found')).rejects.toThrowError(
        NotFoundError
      );
    });
  });

  describe('updatePlatformSettings', () => {
    it('should update minPayoutAmount, record audit log, and return formatted response', async () => {
      vi.spyOn(adminRepository, 'updatePlatformMinPayout').mockResolvedValueOnce({
        id: 'settings-1',
        minPayoutAmount: new Prisma.Decimal('750.00'),
        updatedAt: new Date(),
      });
      vi.spyOn(auditService, 'record').mockResolvedValueOnce(true);

      const result = await adminService.updatePlatformSettings(
        { minPayoutAmount: '750.00' },
        { actorId: 'admin-1', ipAddress: '127.0.0.1' }
      );

      expect(result.minPayoutAmount).toBe('750.00');
      expect(adminRepository.updatePlatformMinPayout).toHaveBeenCalledWith(
        expect.any(Prisma.Decimal),
        expect.any(Object)
      );
    });

    it('should throw ValidationError if minPayoutAmount is negative', async () => {
      await expect(
        adminService.updatePlatformSettings({ minPayoutAmount: '-10' })
      ).rejects.toThrowError(ValidationError);
    });
  });
});

