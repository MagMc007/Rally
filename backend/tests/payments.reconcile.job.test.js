import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  runPaymentReconciliationSweep,
  processPaymentReconciliationJob,
  startPaymentReconcileWorker,
  stopPaymentReconcileWorker,
} from '../src/jobs/payment-reconcile.job.js';
import * as paymentRepository from '../src/modules/payments/repository.js';
import * as paymentService from '../src/modules/payments/service.js';
import * as chapaClient from '../src/integrations/chapa/client.js';

vi.mock('../src/modules/payments/repository.js');
vi.mock('../src/modules/payments/service.js');
vi.mock('../src/integrations/chapa/client.js');
vi.mock('../src/database/client.js', () => ({
  prisma: {},
  withTransaction: vi.fn(async (cb) => cb({})),
}));

describe('Payment Reconciliation Background Worker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stopPaymentReconcileWorker();
  });

  describe('runPaymentReconciliationSweep', () => {
    it('should complete gracefully with zero counts when no stale payments are found', async () => {
      paymentRepository.findStalePendingPayments.mockResolvedValue([]);

      const result = await runPaymentReconciliationSweep(10, 50);

      expect(result).toEqual({ reconciledCount: 0, errorCount: 0 });
      expect(chapaClient.verifyPayment).not.toHaveBeenCalled();
    });

    it('should query gateway and resolve payments for each stale candidate', async () => {
      const stalePayments = [
        { id: 'pay-1', transactionId: 'rally_stale_1' },
        { id: 'pay-2', transactionId: 'rally_stale_2' },
      ];
      paymentRepository.findStalePendingPayments.mockResolvedValue(stalePayments);

      chapaClient.verifyPayment
        .mockResolvedValueOnce({
          txRef: 'rally_stale_1',
          status: 'success',
          amount: '100.00',
        })
        .mockResolvedValueOnce({
          txRef: 'rally_stale_2',
          status: 'failed',
          amount: '200.00',
        });

      paymentService.processVerifiedPayment
        .mockResolvedValueOnce({ processed: true, status: 'SUCCESS' })
        .mockResolvedValueOnce({ processed: true, status: 'FAILED' });

      const result = await runPaymentReconciliationSweep(10, 50);

      expect(result).toEqual({ reconciledCount: 2, errorCount: 0 });
      expect(chapaClient.verifyPayment).toHaveBeenCalledWith('rally_stale_1');
      expect(chapaClient.verifyPayment).toHaveBeenCalledWith('rally_stale_2');
      expect(paymentService.processVerifiedPayment).toHaveBeenCalledTimes(2);
    });

    it('should continue processing candidates if a network error occurs for one', async () => {
      const stalePayments = [
        { id: 'pay-error', transactionId: 'rally_network_err' },
        { id: 'pay-success', transactionId: 'rally_ok' },
      ];
      paymentRepository.findStalePendingPayments.mockResolvedValue(stalePayments);

      chapaClient.verifyPayment
        .mockRejectedValueOnce(new Error('Gateway connection timeout'))
        .mockResolvedValueOnce({
          txRef: 'rally_ok',
          status: 'success',
          amount: '150.00',
        });

      paymentService.processVerifiedPayment.mockResolvedValueOnce({
        processed: true,
        status: 'SUCCESS',
      });

      const result = await runPaymentReconciliationSweep(10, 50);

      expect(result.reconciledCount).toBe(1);
      expect(result.errorCount).toBe(1);
    });
  });

  describe('processPaymentReconciliationJob & Worker Lifecycle', () => {
    it('should execute reconciliation sweep when background queue job handler fires', async () => {
      paymentRepository.findStalePendingPayments.mockResolvedValue([]);

      const result = await processPaymentReconciliationJob({ id: 'job-123' });
      expect(result).toEqual({ reconciledCount: 0, errorCount: 0 });
    });

    it('should start and cleanly stop the interval timer', () => {
      startPaymentReconcileWorker();
      stopPaymentReconcileWorker();
    });
  });
});
