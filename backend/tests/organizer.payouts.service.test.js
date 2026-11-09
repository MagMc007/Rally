import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import * as organizerService from '../src/modules/organizer/service.js';
import * as organizerRepository from '../src/modules/organizer/repository.js';
import * as usersRepository from '../src/modules/users/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import * as chapaClient from '../src/integrations/chapa/client.js';
import { notify } from '../src/modules/notifications/service.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../src/utils/errors.js';

describe('Organizer Payouts Domain Service', () => {
  const organizerId = '11111111-1111-1111-1111-111111111111';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('getPayoutBalance', () => {
    it('should return 2-decimal formatted balance metrics with canWithdraw flag', async () => {
      vi.spyOn(organizerRepository, 'getOrganizerPayoutBalance').mockResolvedValueOnce({
        completedNetSales: new Prisma.Decimal('10000.00'),
        refundsDeducted: new Prisma.Decimal('500.00'),
        totalPayoutsDeducted: new Prisma.Decimal('2000.00'),
        availableBalance: new Prisma.Decimal('7500.00'),
        minPayoutAmount: new Prisma.Decimal('500.00'),
        activePayoutsCount: 2,
      });

      const result = await organizerService.getPayoutBalance(organizerId);

      expect(result.completedNetSales).toBe('10000.00');
      expect(result.refundsDeducted).toBe('500.00');
      expect(result.totalPayoutsDeducted).toBe('2000.00');
      expect(result.availableBalance).toBe('7500.00');
      expect(result.minPayoutAmount).toBe('500.00');
      expect(result.activePayoutsCount).toBe(2);
      expect(result.canWithdraw).toBe(true);
    });

    it('should mark canWithdraw as false when availableBalance < minPayoutAmount', async () => {
      vi.spyOn(organizerRepository, 'getOrganizerPayoutBalance').mockResolvedValueOnce({
        completedNetSales: new Prisma.Decimal('1000.00'),
        refundsDeducted: new Prisma.Decimal('0.00'),
        totalPayoutsDeducted: new Prisma.Decimal('800.00'),
        availableBalance: new Prisma.Decimal('200.00'),
        minPayoutAmount: new Prisma.Decimal('500.00'),
        activePayoutsCount: 1,
      });

      const result = await organizerService.getPayoutBalance(organizerId);

      expect(result.availableBalance).toBe('200.00');
      expect(result.canWithdraw).toBe(false);
    });
  });

  describe('orderPayout (3-Phase Execution Model)', () => {
    const validPayoutData = {
      amount: '1200.00',
      bankCode: 'cbe',
      bankName: 'Commercial Bank of Ethiopia',
      accountNumber: '100012345678',
      accountName: 'Abebe Bikila',
    };

    it('should throw 400 MINIMUM_WITHDRAWAL_REQUIRED if requested amount is less than minPayoutAmount', async () => {
      vi.spyOn(organizerRepository, 'lockOrganizerForPayout').mockResolvedValueOnce({ id: organizerId });
      vi.spyOn(organizerRepository, 'getOrganizerPayoutBalance').mockResolvedValueOnce({
        availableBalance: new Prisma.Decimal('5000.00'),
        minPayoutAmount: new Prisma.Decimal('500.00'),
      });

      await expect(
        organizerService.orderPayout(organizerId, { ...validPayoutData, amount: '300.00' })
      ).rejects.toThrowError(AppError);
    });

    it('should throw 409 INSUFFICIENT_FUNDS if requested amount exceeds available balance', async () => {
      vi.spyOn(organizerRepository, 'lockOrganizerForPayout').mockResolvedValueOnce({ id: organizerId });
      vi.spyOn(organizerRepository, 'getOrganizerPayoutBalance').mockResolvedValueOnce({
        availableBalance: new Prisma.Decimal('800.00'),
        minPayoutAmount: new Prisma.Decimal('500.00'),
      });

      await expect(
        organizerService.orderPayout(organizerId, { ...validPayoutData, amount: '1200.00' })
      ).rejects.toThrowError(ConflictError);
    });

    it('should complete Phase 1, Phase 2, and Phase 3 on immediate gateway transfer success', async () => {
      vi.spyOn(organizerRepository, 'lockOrganizerForPayout').mockResolvedValueOnce({ id: organizerId });
      vi.spyOn(organizerRepository, 'getOrganizerPayoutBalance').mockResolvedValueOnce({
        availableBalance: new Prisma.Decimal('5000.00'),
        minPayoutAmount: new Prisma.Decimal('500.00'),
      });

      const createdReservation = {
        id: 'payout-123',
        organizerId,
        amount: new Prisma.Decimal('1200.00'),
        status: 'PROCESSING',
        bankCode: 'cbe',
        bankName: 'Commercial Bank of Ethiopia',
        accountNumber: '100012345678',
        accountName: 'Abebe Bikila',
        payoutReference: 'PO-20261109-TEST01',
      };
      vi.spyOn(organizerRepository, 'createPayout').mockResolvedValueOnce(createdReservation);
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: organizerId,
        name: 'Abebe',
        email: 'abebe@example.com',
      });
      vi.spyOn(auditService, 'record').mockResolvedValue(true);
      vi.spyOn(notify, 'organizerPayout').mockResolvedValue(true);

      // Phase 2 Gateway success
      vi.spyOn(chapaClient, 'transferToBank').mockResolvedValueOnce({
        status: 'success',
        reference: 'PO-20261109-TEST01',
        gatewayReference: 'CHAPA-TRX-888',
        raw: {},
      });

      // Phase 3 update
      const completedPayout = {
        ...createdReservation,
        status: 'COMPLETED',
        gatewayReference: 'CHAPA-TRX-888',
        processedAt: new Date(),
      };
      vi.spyOn(organizerRepository, 'updatePayout').mockResolvedValueOnce(completedPayout);

      const result = await organizerService.orderPayout(organizerId, validPayoutData);

      expect(organizerRepository.lockOrganizerForPayout).toHaveBeenCalled();
      expect(chapaClient.transferToBank).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: '1200.00',
          accountNumber: '100012345678',
          bankName: 'Commercial Bank of Ethiopia',
          reference: expect.stringMatching(/^PO-/),
        })
      );
      expect(organizerRepository.updatePayout).toHaveBeenCalledWith(
        'payout-123',
        expect.objectContaining({
          status: 'COMPLETED',
          gatewayReference: 'CHAPA-TRX-888',
        })
      );
      expect(result.status).toBe('COMPLETED');
      expect(result.amount).toBe('1200.00');
    });

    it('should mark payout FAILED and notify organizer when gateway rejects transfer', async () => {
      vi.spyOn(organizerRepository, 'lockOrganizerForPayout').mockResolvedValueOnce({ id: organizerId });
      vi.spyOn(organizerRepository, 'getOrganizerPayoutBalance').mockResolvedValueOnce({
        availableBalance: new Prisma.Decimal('5000.00'),
        minPayoutAmount: new Prisma.Decimal('500.00'),
      });

      const createdReservation = {
        id: 'payout-456',
        organizerId,
        amount: new Prisma.Decimal('1200.00'),
        status: 'PROCESSING',
        bankCode: 'cbe',
        bankName: 'Commercial Bank of Ethiopia',
        accountNumber: '100012345678',
        accountName: 'Abebe Bikila',
        payoutReference: 'PO-20261109-TEST02',
      };
      vi.spyOn(organizerRepository, 'createPayout').mockResolvedValueOnce(createdReservation);
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: organizerId,
        name: 'Abebe',
        email: 'abebe@example.com',
      });
      vi.spyOn(auditService, 'record').mockResolvedValue(true);
      vi.spyOn(notify, 'organizerPayout').mockResolvedValue(true);

      // Phase 2 Gateway failure
      vi.spyOn(chapaClient, 'transferToBank').mockRejectedValueOnce(
        new Error('Account number not found at destination bank')
      );

      const failedPayout = {
        ...createdReservation,
        status: 'FAILED',
        failureReason: 'Account number not found at destination bank',
      };
      vi.spyOn(organizerRepository, 'updatePayout').mockResolvedValueOnce(failedPayout);

      const result = await organizerService.orderPayout(organizerId, validPayoutData);

      expect(organizerRepository.updatePayout).toHaveBeenCalledWith(
        'payout-456',
        expect.objectContaining({
          status: 'FAILED',
          failureReason: 'Account number not found at destination bank',
        })
      );
      expect(result.status).toBe('FAILED');
    });
  });

  describe('verifyPayoutStatus', () => {
    it('should return payout immediately if already COMPLETED or FAILED', async () => {
      const verifySpy = vi.spyOn(chapaClient, 'verifyTransfer').mockResolvedValueOnce({});
      vi.spyOn(organizerRepository, 'findPayoutById').mockResolvedValueOnce({
        id: 'p-1',
        status: 'COMPLETED',
        amount: new Prisma.Decimal('500.00'),
      });

      const result = await organizerService.verifyPayoutStatus('p-1');
      expect(result.status).toBe('COMPLETED');
      expect(verifySpy).not.toHaveBeenCalled();
    });

    it('should verify with gateway and transition PROCESSING to COMPLETED on success', async () => {
      vi.spyOn(organizerRepository, 'findPayoutById').mockResolvedValueOnce({
        id: 'p-2',
        organizerId,
        status: 'PROCESSING',
        payoutReference: 'PO-REF-2',
        amount: new Prisma.Decimal('800.00'),
      });
      vi.spyOn(chapaClient, 'verifyTransfer').mockResolvedValueOnce({
        status: 'success',
        gatewayReference: 'CHAPA-VERIFY-1',
        raw: {},
      });
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: organizerId,
        email: 'org@example.com',
      });
      vi.spyOn(organizerRepository, 'updatePayout').mockResolvedValueOnce({
        id: 'p-2',
        organizerId,
        status: 'COMPLETED',
        payoutReference: 'PO-REF-2',
        amount: new Prisma.Decimal('800.00'),
      });
      vi.spyOn(auditService, 'record').mockResolvedValue(true);
      vi.spyOn(notify, 'organizerPayout').mockResolvedValue(true);

      const result = await organizerService.verifyPayoutStatus('p-2');

      expect(organizerRepository.updatePayout).toHaveBeenCalledWith(
        'p-2',
        expect.objectContaining({ status: 'COMPLETED' })
      );
      expect(result.status).toBe('COMPLETED');
    });
  });

  describe('processPayoutWebhook', () => {
    it('should return alreadyFinalized if payout was previously completed', async () => {
      vi.spyOn(organizerRepository, 'findPayoutById').mockResolvedValueOnce({
        id: 'p-already',
        status: 'COMPLETED',
        payoutReference: 'PO-ALREADY',
        amount: new Prisma.Decimal('1000.00'),
      });

      const result = await organizerService.processPayoutWebhook({ reference: 'PO-ALREADY' });

      expect(result.alreadyFinalized).toBe(true);
      expect(result.status).toBe('COMPLETED');
    });

    it('should verify and transition status to COMPLETED upon receiving webhook', async () => {
      vi.spyOn(organizerRepository, 'findPayoutById').mockResolvedValueOnce({
        id: 'p-webhook',
        organizerId,
        status: 'PROCESSING',
        payoutReference: 'PO-WEBHOOK',
        amount: new Prisma.Decimal('1000.00'),
      });
      vi.spyOn(chapaClient, 'verifyTransfer').mockResolvedValueOnce({
        status: 'success',
        gatewayReference: 'CHAPA-WH-1',
        raw: {},
      });
      vi.spyOn(usersRepository, 'findById').mockResolvedValueOnce({
        id: organizerId,
        email: 'org@example.com',
      });
      vi.spyOn(organizerRepository, 'updatePayout').mockResolvedValueOnce({
        id: 'p-webhook',
        organizerId,
        status: 'COMPLETED',
        payoutReference: 'PO-WEBHOOK',
        amount: new Prisma.Decimal('1000.00'),
      });
      vi.spyOn(auditService, 'record').mockResolvedValue(true);
      vi.spyOn(notify, 'organizerPayout').mockResolvedValue(true);

      const result = await organizerService.processPayoutWebhook({ reference: 'PO-WEBHOOK' });

      expect(result.status).toBe('COMPLETED');
      expect(organizerRepository.updatePayout).toHaveBeenCalledWith(
        'p-webhook',
        expect.objectContaining({ status: 'COMPLETED' })
      );
    });
  });

  describe('getOrganizerPayoutDetail', () => {
    it('should throw 403 ForbiddenError if payout does not belong to requesting organizer', async () => {
      vi.spyOn(organizerRepository, 'findPayoutById').mockResolvedValueOnce({
        id: 'p-other',
        organizerId: '99999999-9999-9999-9999-999999999999',
      });

      await expect(
        organizerService.getOrganizerPayoutDetail(organizerId, 'p-other')
      ).rejects.toThrowError(ForbiddenError);
    });

    it('should throw 404 NotFoundError if payout does not exist', async () => {
      vi.spyOn(organizerRepository, 'findPayoutById').mockResolvedValueOnce(null);

      await expect(
        organizerService.getOrganizerPayoutDetail(organizerId, 'non-existent')
      ).rejects.toThrowError(NotFoundError);
    });
  });
});
