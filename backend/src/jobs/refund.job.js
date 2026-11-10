import { processApprovedRefundBatch } from '../modules/payments/service.js';
import { registerWorker } from './queue.js';
import { runTrackedSweep } from './coordinator.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const REFUND_QUEUE_NAME = 'refund-processor';
export const REFUND_JOB_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
export const DEFAULT_BATCH_SIZE = 20;

let intervalTimer = null;

/**
 * Executes a single sweep to process APPROVED refunds via Chapa and finalize state transitions.
 * Utilizes FOR UPDATE SKIP LOCKED to prevent multiple workers from executing duplicate refunds.
 *
 * @param {number} [batchSize=DEFAULT_BATCH_SIZE] Number of refunds to process
 * @returns {Promise<{ processed: number, succeeded: number, failed: number }>}
 */
export async function runRefundSweep(batchSize = DEFAULT_BATCH_SIZE) {
  try {
    const result = await processApprovedRefundBatch(batchSize);
    if (result.processed > 0) {
      logger.info(
        { processed: result.processed, succeeded: result.succeeded, failed: result.failed },
        'Completed refund processing sweep'
      );
    }
    return result;
  } catch (error) {
    logger.error(
      { error: error.message },
      'Encountered error during refund processing sweep'
    );
    throw error;
  }
}

/**
 * Queue handler wrapper for pg-boss or task runners.
 *
 * @param {object} [job]
 * @returns {Promise<{ processed: number, succeeded: number, failed: number }>}
 */
export async function processRefundJob(job) {
  const batchSize = job?.data?.batchSize || DEFAULT_BATCH_SIZE;
  return runTrackedSweep(REFUND_QUEUE_NAME, () => runRefundSweep(batchSize));
}

/**
 * Starts the periodic refund background worker.
 */
export async function startRefundWorker() {
  if (env.NODE_ENV === 'test') {
    return;
  }

  try {
    await registerWorker(REFUND_QUEUE_NAME, processRefundJob);
    logger.info('Registered refund processor queue worker');
  } catch (error) {
    logger.warn(
      { error: error.message },
      'Could not register refund queue worker; falling back to interval timer'
    );
  }

  if (!intervalTimer) {
    intervalTimer = setInterval(async () => {
      try {
        await runTrackedSweep(REFUND_QUEUE_NAME, () => runRefundSweep());
      } catch (err) {
        logger.error({ error: err.message }, 'Periodic refund sweep failed');
      }
    }, REFUND_JOB_INTERVAL_MS);

    intervalTimer.unref();
  }
}

/**
 * Stops the periodic refund background timer.
 */
export function stopRefundWorker() {
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
}

export default {
  REFUND_QUEUE_NAME,
  REFUND_JOB_INTERVAL_MS,
  runRefundSweep,
  processRefundJob,
  startRefundWorker,
  stopRefundWorker,
};

