import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  runTrackedSweep,
  drainActiveSweeps,
  tryAcquireAdvisoryXactLock,
  getActiveSweepCount,
} from '../src/jobs/coordinator.js';
import { createTimeoutFetch } from '../src/config/supabase.js';
import * as smtpClient from '../src/integrations/smtp/client.js';
import * as chapaClient from '../src/integrations/chapa/client.js';
import { prisma } from '../src/database/client.js';
import * as paymentRepository from '../src/modules/payments/repository.js';
import { processApprovedRefundBatch } from '../src/modules/payments/service.js';
import { REFUND_STATUS } from '../src/modules/payments/constants.js';

describe('Reliability & Job Concurrency Hardening', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    chapaClient.setFetchOverride(null);
    smtpClient.setSmtpTransporter(null);
  });

  describe('Job Sweep Coordinator', () => {
    it('prevents concurrent duplicate runs of the same job key within one process', async () => {
      let releaseFirst;
      const firstGate = new Promise((resolve) => {
        releaseFirst = resolve;
      });

      const firstRun = runTrackedSweep('test-job-overlap', async () => {
        await firstGate;
        return { processed: 1 };
      });

      expect(getActiveSweepCount()).toBe(1);

      const secondRun = await runTrackedSweep('test-job-overlap', async () => {
        return { processed: 99 };
      });
      expect(secondRun).toEqual({ skipped: true });

      releaseFirst();
      await expect(firstRun).resolves.toEqual({ processed: 1 });
      expect(getActiveSweepCount()).toBe(0);
    });

    it('drains in-flight sweeps before resolving shutdown drain', async () => {
      let completed = false;
      const activeSweep = runTrackedSweep('test-job-drain', async () => {
        await new Promise((resolve) => setTimeout(resolve, 40));
        completed = true;
      });

      await drainActiveSweeps(1000);
      await activeSweep;
      expect(completed).toBe(true);
    });

    it('acquires transaction-scoped PostgreSQL advisory locks and passes through on mocked tx', async () => {
      expect(await tryAcquireAdvisoryXactLock({}, 910001)).toBe(true);

      const mockTxTrue = {
        $queryRaw: vi.fn().mockResolvedValueOnce([{ acquired: true }]),
      };
      expect(await tryAcquireAdvisoryXactLock(mockTxTrue, 910001)).toBe(true);

      const mockTxFalse = {
        $queryRaw: vi.fn().mockResolvedValueOnce([{ acquired: false }]),
      };
      expect(await tryAcquireAdvisoryXactLock(mockTxFalse, 910001)).toBe(false);
    });
  });

  describe('External HTTP & SMTP Timeouts', () => {
    it('aborts Supabase fetch calls that exceed the configured timeout', async () => {
      const slowFetch = vi.fn((_url, { signal }) => {
        return new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason));
        });
      });

      const timedFetch = createTimeoutFetch(30, slowFetch);
      await expect(timedFetch('https://mock.supabase.co/auth/v1/user')).rejects.toThrow(
        /timed out/i
      );
    });

    it('closes pooled SMTP transporter cleanly on shutdown', () => {
      const closeSpy = vi.fn();
      smtpClient.setSmtpTransporter({ close: closeSpy });

      smtpClient.closeSmtpTransporter();
      expect(closeSpy).toHaveBeenCalledTimes(1);

      // Calling a second time is a safe no-op
      smtpClient.closeSmtpTransporter();
      expect(closeSpy).toHaveBeenCalledTimes(1);
    });

    it('sends Idempotency-Key header on Chapa refund requests', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ status: 'success', data: { reference: 'ref-123' } }),
      });
      chapaClient.setFetchOverride(fetchMock);

      await chapaClient.refundPayment({
        txRef: 'rally_tx_1',
        amount: '100.00',
        reason: 'Event cancelled',
        idempotencyKey: 'refund-uuid-1',
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, requestInit] = fetchMock.mock.calls[0];
      expect(requestInit.headers['Idempotency-Key']).toBe('refund-uuid-1');
    });
  });

  describe('Batch Refund Concurrency Guard', () => {
    it('skips Phase 3 finalization if refund was already finalized by another worker', async () => {
      const mockRefund = {
        id: 'ref-race-1',
        orderId: 'order-race-1',
        paymentId: 'pay-race-1',
        requestedBy: 'user-1',
        amount: '100.00',
        reason: 'Cancelled',
        status: REFUND_STATUS.APPROVED,
      };

      vi.spyOn(prisma, '$transaction').mockImplementation(async (fn) => fn({}));
      vi.spyOn(paymentRepository, 'lockApprovedRefundsBatch').mockResolvedValueOnce([mockRefund]);
      vi.spyOn(paymentRepository, 'findById').mockResolvedValueOnce({
        id: 'pay-race-1',
        transactionId: 'tx-race-1',
      });

      chapaClient.setFetchOverride(
        vi.fn().mockResolvedValue({
          ok: true,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ status: 'success', data: { reference: 'chapa-ref' } }),
        })
      );

      // Simulate another worker having already transitioned the refund to PROCESSED
      vi.spyOn(paymentRepository, 'lockRefundById').mockResolvedValueOnce({
        ...mockRefund,
        status: REFUND_STATUS.PROCESSED,
      });
      const updateRefundSpy = vi.spyOn(paymentRepository, 'updateRefund');

      const result = await processApprovedRefundBatch(10);

      expect(result).toEqual({ processed: 1, succeeded: 0, failed: 0 });
      expect(updateRefundSpy).not.toHaveBeenCalled();
    });
  });
});

