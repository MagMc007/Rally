import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as eventCompletionJob from '../src/jobs/event-completion.job.js';
import * as eventRepository from '../src/modules/events/repository.js';

describe('Event Completion Background Job', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    eventCompletionJob.stopEventCompletionWorker();
  });

  describe('runEventCompletionSweep', () => {
    it('should invoke repository.batchCompletePastEvents with cutoff date and return completed count', async () => {
      vi.spyOn(eventRepository, 'batchCompletePastEvents').mockResolvedValueOnce({ count: 3 });

      const testDate = new Date('2026-11-01T00:00:00Z');
      const result = await eventCompletionJob.runEventCompletionSweep(testDate);

      expect(eventRepository.batchCompletePastEvents).toHaveBeenCalledWith(testDate);
      expect(result).toEqual({ completedCount: 3 });
    });

    it('should propagate repository errors', async () => {
      vi.spyOn(eventRepository, 'batchCompletePastEvents').mockRejectedValueOnce(
        new Error('Database connectivity error')
      );

      await expect(eventCompletionJob.runEventCompletionSweep()).rejects.toThrow(
        'Database connectivity error'
      );
    });
  });

  describe('processEventCompletionJob', () => {
    it('should delegate to runEventCompletionSweep', async () => {
      vi.spyOn(eventRepository, 'batchCompletePastEvents').mockResolvedValueOnce({ count: 1 });

      const result = await eventCompletionJob.processEventCompletionJob({ id: 'job-1' });

      expect(eventRepository.batchCompletePastEvents).toHaveBeenCalled();
      expect(result).toEqual({ completedCount: 1 });
    });
  });
});
