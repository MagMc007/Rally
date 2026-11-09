import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as adminRepository from '../src/modules/admin/repository.js';
import { prisma } from '../src/database/client.js';

describe('Admin Repository Payout Queries', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('listAllPlatformPayouts', () => {
    it('should paginate platform payouts and filter by status and organizer', async () => {
      vi.spyOn(prisma.payout, 'count').mockResolvedValueOnce(1);
      vi.spyOn(prisma.payout, 'findMany').mockResolvedValueOnce([
        {
          id: 'p-1',
          amount: '1200.00',
          status: 'COMPLETED',
          organizer: { id: 'org-1', name: 'Organizer 1' },
        },
      ]);

      const result = await adminRepository.listAllPlatformPayouts({
        status: 'COMPLETED',
        organizerId: 'org-1',
        page: 1,
        limit: 10,
      });

      expect(prisma.payout.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          status: 'COMPLETED',
          organizerId: 'org-1',
        }),
      });
      expect(prisma.payout.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
          skip: 0,
          orderBy: { createdAt: 'desc' },
        })
      );
      expect(result.total).toBe(1);
      expect(result.payouts).toHaveLength(1);
    });

    it('should apply search filter across reference, bank details, and organizer identity', async () => {
      vi.spyOn(prisma.payout, 'count').mockResolvedValueOnce(1);
      vi.spyOn(prisma.payout, 'findMany').mockResolvedValueOnce([]);

      await adminRepository.listAllPlatformPayouts({ search: 'PO-REF' });

      expect(prisma.payout.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { payoutReference: { contains: 'PO-REF', mode: 'insensitive' } },
            { bankName: { contains: 'PO-REF', mode: 'insensitive' } },
          ]),
        }),
      });
    });
  });

  describe('findPlatformPayoutById', () => {
    it('should query payout by UUID with relational organizer context', async () => {
      const payoutId = '11111111-1111-4111-a111-111111111111';
      vi.spyOn(prisma.payout, 'findFirst').mockResolvedValueOnce({
        id: payoutId,
        payoutReference: 'PO-123456',
        amount: '2500.00',
        organizer: {
          id: 'org-1',
          name: 'Organizer One',
          email: 'org@example.com',
        },
      });

      const result = await adminRepository.findPlatformPayoutById(payoutId);

      expect(prisma.payout.findFirst).toHaveBeenCalledWith({
        where: { OR: [{ id: payoutId }, { payoutReference: payoutId }] },
        include: expect.any(Object),
      });
      expect(result.id).toBe(payoutId);
      expect(result.organizer.name).toBe('Organizer One');
    });
  });

  describe('updatePlatformMinPayout', () => {
    it('should update existing platform settings record when present', async () => {
      vi.spyOn(prisma.platformSettings, 'findFirst').mockResolvedValueOnce({
        id: 'settings-1',
        minPayoutAmount: '500.00',
      });
      vi.spyOn(prisma.platformSettings, 'update').mockResolvedValueOnce({
        id: 'settings-1',
        minPayoutAmount: '1000.00',
      });

      const result = await adminRepository.updatePlatformMinPayout('1000.00');

      expect(prisma.platformSettings.update).toHaveBeenCalledWith({
        where: { id: 'settings-1' },
        data: { minPayoutAmount: expect.any(Object) },
      });
      expect(result.minPayoutAmount).toBe('1000.00');
    });

    it('should create platform settings record when none exists', async () => {
      vi.spyOn(prisma.platformSettings, 'findFirst').mockResolvedValueOnce(null);
      vi.spyOn(prisma.platformSettings, 'create').mockResolvedValueOnce({
        id: 'settings-new',
        minPayoutAmount: '750.00',
      });

      const result = await adminRepository.updatePlatformMinPayout(750);

      expect(prisma.platformSettings.create).toHaveBeenCalledWith({
        data: { minPayoutAmount: expect.any(Object) },
      });
      expect(result.id).toBe('settings-new');
    });
  });
});

