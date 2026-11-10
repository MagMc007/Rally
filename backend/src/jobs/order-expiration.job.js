import { withTransaction } from '../database/client.js';
import { findExpiredPendingOrders, cancelPendingOrder } from '../modules/orders/repository.js';
import * as inventory from '../modules/orders/inventory.js';
import * as auditService from '../modules/audit/service.js';
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from '../modules/audit/constants.js';
import { registerWorker } from './queue.js';
import {
  ADVISORY_LOCK_IDS,
  runTrackedSweep,
  tryAcquireAdvisoryXactLock,
} from './coordinator.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const ORDER_EXPIRATION_QUEUE_NAME = 'order-expiration';
export const ORDER_EXPIRATION_INTERVAL_MS = 60 * 1000; // 1 minute

let intervalTimer = null;

/**
 * Domain extension hook invoked when an unfulfilled order hold expires.
 * Serves as an integration point for waitlist notifications.
 *
 * @param {object} tx Prisma transaction client
 * @param {object} order Expired order record
 * @returns {Promise<void>}
 */
export async function onOrderExpired(tx, order) {
  logger.debug(
    { orderId: order.id, ticketTypeId: order.ticketTypeId },
    'Order expired; inventory restored and notification hook triggered'
  );
}

/**
 * Executes a single sweep to locate and cancel expired PENDING checkout orders,
 * safely restoring held inventory to available stock.
 * Uses SELECT ... FOR UPDATE SKIP LOCKED to prevent contention across multiple workers.
 *
 * @param {number} [batchSize=50] Maximum number of expired orders to process in one sweep
 * @returns {Promise<{ expiredCount: number }>}
 */
export async function runOrderExpirationSweep(batchSize = 50) {
  let totalExpired = 0;

  try {
    await withTransaction(async (tx) => {
      const acquired = await tryAcquireAdvisoryXactLock(tx, ADVISORY_LOCK_IDS.ORDER_EXPIRATION);
      if (!acquired) {
        logger.debug('Skipping order expiration sweep because another worker holds the advisory lock');
        return;
      }

      const expiredOrders = await findExpiredPendingOrders(batchSize, tx);
      if (!expiredOrders || expiredOrders.length === 0) {
        return;
      }

      for (const order of expiredOrders) {
        const cancelledCount = await cancelPendingOrder(order.id, tx);
        if (cancelledCount === 0) {
          continue;
        }

        await inventory.release(tx, order.ticketTypeId, order.quantity);

        await auditService.log(
          {
            userId: null,
            action: AUDIT_ACTIONS.ORDER_EXPIRED,
            entityType: AUDIT_ENTITIES.ORDER,
            entityId: order.id,
            metadata: {
              ticketTypeId: order.ticketTypeId,
              quantity: order.quantity,
            },
          },
          tx
        );

        await onOrderExpired(tx, order);
        totalExpired++;
      }
    });

    if (totalExpired > 0) {
      logger.info(
        { expiredCount: totalExpired },
        'Order expiration sweep successfully cancelled expired holds and released inventory'
      );
    } else {
      logger.debug('Order expiration sweep completed; no expired holds found');
    }

    return { expiredCount: totalExpired };
  } catch (error) {
    logger.error(
      { error: error.message },
      'Error during order expiration sweep execution'
    );
    throw error;
  }
}

/**
 * Worker handler for background queue job invocations.
 *
 * @param {object} [job]
 * @returns {Promise<{ expiredCount: number }>}
 */
export async function processOrderExpirationJob(job) {
  logger.info({ jobId: job?.id }, 'Processing background order expiration job');
  return runTrackedSweep(ORDER_EXPIRATION_QUEUE_NAME, () => runOrderExpirationSweep());
}

/**
 * Initializes and starts the periodic order expiration background worker.
 *
 * @returns {Promise<void>}
 */
export async function startOrderExpirationWorker() {
  if (env.NODE_ENV === 'test') {
    return;
  }

  try {
    await registerWorker(ORDER_EXPIRATION_QUEUE_NAME, processOrderExpirationJob);
    logger.info('Order expiration worker registered successfully with queue engine');
  } catch (error) {
    logger.warn(
      { error: error.message },
      'Could not register order expiration queue worker; relying on internal interval timer'
    );
  }

  if (!intervalTimer) {
    intervalTimer = setInterval(async () => {
      try {
        await runTrackedSweep(ORDER_EXPIRATION_QUEUE_NAME, () => runOrderExpirationSweep());
      } catch (err) {
        logger.error({ error: err.message }, 'Periodic order expiration sweep failed');
      }
    }, ORDER_EXPIRATION_INTERVAL_MS);

    intervalTimer.unref();
  }
}

/**
 * Stops the periodic order expiration timer.
 */
export function stopOrderExpirationWorker() {
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
}

export default {
  ORDER_EXPIRATION_QUEUE_NAME,
  ORDER_EXPIRATION_INTERVAL_MS,
  onOrderExpired,
  runOrderExpirationSweep,
  processOrderExpirationJob,
  startOrderExpirationWorker,
  stopOrderExpirationWorker,
};
