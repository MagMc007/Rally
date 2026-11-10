import { withTransaction } from '../database/client.js';
import * as paymentRepository from '../modules/payments/repository.js';
import * as paymentService from '../modules/payments/service.js';
import * as chapaClient from '../integrations/chapa/client.js';
import { registerWorker } from './queue.js';
import {
  ADVISORY_LOCK_IDS,
  runTrackedSweep,
  tryAcquireAdvisoryXactLock,
} from './coordinator.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const PAYMENT_RECONCILE_QUEUE_NAME = 'payment-reconciliation';
export const PAYMENT_RECONCILE_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
export const DEFAULT_STALE_PAYMENT_MINUTES = 10;

let intervalTimer = null;

/**
 * Executes a single sweep to reconcile stale PENDING payments against the Chapa gateway.
 * Identifies payments that were never confirmed via webhook (e.g. dropped callbacks or network splits)
 * using SELECT ... FOR UPDATE SKIP LOCKED to prevent concurrency contention across multiple workers.
 *
 * @param {number} [staleMinutes=DEFAULT_STALE_PAYMENT_MINUTES] Minimum age threshold in minutes
 * @param {number} [batchSize=50] Maximum number of records to process in one execution sweep
 * @returns {Promise<{ reconciledCount: number, errorCount: number }>}
 */
export async function runPaymentReconciliationSweep(
  staleMinutes = DEFAULT_STALE_PAYMENT_MINUTES,
  batchSize = 50
) {
  let reconciledCount = 0;
  let errorCount = 0;

  let candidates = [];
  try {
    // 1. Locate stale pending payments with row locking
    await withTransaction(async (tx) => {
      const acquired = await tryAcquireAdvisoryXactLock(tx, ADVISORY_LOCK_IDS.PAYMENT_RECONCILE);
      if (!acquired) {
        logger.debug('Skipping payment reconciliation sweep because another worker holds the advisory lock');
        return;
      }

      candidates = await paymentRepository.findStalePendingPayments(staleMinutes, batchSize, tx);
    });
  } catch (error) {
    logger.error(
      { error: error.message },
      'Failed to query stale pending payments for reconciliation sweep'
    );
    throw error;
  }

  if (!candidates || candidates.length === 0) {
    logger.debug('Payment reconciliation sweep completed; no stale pending payments found');
    return { reconciledCount: 0, errorCount: 0 };
  }

  logger.info(
    { candidateCount: candidates.length },
    'Processing stale pending payments during reconciliation sweep'
  );

  // 2. Reconcile each stale payment directly with Chapa outside the DB query transaction
  for (const candidate of candidates) {
    try {
      const verifiedData = await chapaClient.verifyPayment(candidate.transactionId);

      const result = await paymentService.processVerifiedPayment(verifiedData);

      if (result.processed) {
        reconciledCount++;
        logger.info(
          {
            paymentId: candidate.id,
            transactionId: candidate.transactionId,
            status: result.status,
          },
          'Successfully reconciled stale payment with Chapa'
        );
      }
    } catch (err) {
      errorCount++;
      logger.warn(
        {
          paymentId: candidate.id,
          transactionId: candidate.transactionId,
          error: err.message,
        },
        'Encountered error while reconciling stale payment with gateway'
      );
    }
  }

  logger.info(
    { reconciledCount, errorCount, totalProcessed: candidates.length },
    'Completed payment reconciliation sweep'
  );

  return { reconciledCount, errorCount };
}

/**
 * Worker handler for background queue job invocations.
 *
 * @param {object} [job]
 * @returns {Promise<{ reconciledCount: number, errorCount: number }>}
 */
export async function processPaymentReconciliationJob(job) {
  logger.info({ jobId: job?.id }, 'Processing background payment reconciliation job');
  return runTrackedSweep(PAYMENT_RECONCILE_QUEUE_NAME, () => runPaymentReconciliationSweep());
}

/**
 * Initializes and starts the periodic payment reconciliation background worker.
 *
 * @returns {Promise<void>}
 */
export async function startPaymentReconcileWorker() {
  if (env.NODE_ENV === 'test') {
    return;
  }

  try {
    await registerWorker(PAYMENT_RECONCILE_QUEUE_NAME, processPaymentReconciliationJob);
    logger.info('Payment reconciliation worker registered with background queue engine');
  } catch (error) {
    logger.warn(
      { error: error.message },
      'Could not register payment reconciliation queue worker; falling back to interval timer'
    );
  }

  if (!intervalTimer) {
    intervalTimer = setInterval(async () => {
      try {
        await runTrackedSweep(PAYMENT_RECONCILE_QUEUE_NAME, () => runPaymentReconciliationSweep());
      } catch (err) {
        logger.error({ error: err.message }, 'Periodic payment reconciliation sweep failed');
      }
    }, PAYMENT_RECONCILE_INTERVAL_MS);

    intervalTimer.unref();
  }
}

/**
 * Stops the periodic payment reconciliation timer.
 */
export function stopPaymentReconcileWorker() {
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
}

export default {
  PAYMENT_RECONCILE_QUEUE_NAME,
  PAYMENT_RECONCILE_INTERVAL_MS,
  runPaymentReconciliationSweep,
  processPaymentReconciliationJob,
  startPaymentReconcileWorker,
  stopPaymentReconcileWorker,
};
