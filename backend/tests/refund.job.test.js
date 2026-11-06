import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as refundJob from '../src/jobs/refund.job.js';
import * as paymentService from '../src/modules/payments/service.js';
import * as queueModule from '../src/jobs/queue.js';

describe('Refund Processor Background Job', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    refundJob.stopRefundWorker();
  });

  describe('runRefundSweep', () => {
    it('should delegate to processApprovedRefundBatch and return summary stats', async () => {
      vi.spyOn(paymentService, 'processApprovedRefundBatch').mockResolvedValue({
        processed: 3,
        succeeded: 2,
        failed: 1,
      });

      const result = await refundJob.runRefundSweep(20);

      expect(paymentService.processApprovedRefundBatch).toHaveBeenCalledWith(20);
      expect(result).toEqual({
        processed: 3,
        succeeded: 2,
        failed: 1,
      });
    });

    it('should bubble up errors when processApprovedRefundBatch fails', async () => {
      vi.spyOn(paymentService, 'processApprovedRefundBatch').mockRejectedValue(
        new Error('Database lock acquisition timeout')
      );

      await expect(refundJob.runRefundSweep()).rejects.toThrow(
        'Database lock acquisition timeout'
      );
    });
  });

  describe('processRefundJob', () => {
    it('should extract batchSize from job payload and invoke sweep', async () => {
      vi.spyOn(paymentService, 'processApprovedRefundBatch').mockResolvedValue({
        processed: 0,
        succeeded: 0,
        failed: 0,
      });

      const result = await refundJob.processRefundJob({
        data: { batchSize: 10 },
      });

      expect(paymentService.processApprovedRefundBatch).toHaveBeenCalledWith(10);
      expect(result.processed).toBe(0);
    });
  });

  describe('startRefundWorker & stopRefundWorker', () => {
    it('should safely start and stop interval worker without leaks', async () => {
      vi.spyOn(queueModule, 'registerWorker').mockResolvedValue(true);

      await refundJob.startRefundWorker();
      refundJob.stopRefundWorker();
    });
  });
});

