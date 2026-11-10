import { logger } from '../utils/logger.js';

export const ADVISORY_LOCK_IDS = {
  ORDER_EXPIRATION: 910001,
  EVENT_COMPLETION: 910002,
  PAYMENT_RECONCILE: 910003,
  REFUND_BATCH: 910004,
};

const activeSweepKeys = new Set();
const inFlightSweeps = new Set();

/**
 * Executes a background sweep while preventing concurrent duplicate runs of the
 * same job key within this process and tracking it for graceful shutdown draining.
 *
 * @template T
 * @param {string} jobKey Unique job identifier
 * @param {() => Promise<T>} fn Async sweep callback
 * @returns {Promise<T|{ skipped: true }>}
 */
export async function runTrackedSweep(jobKey, fn) {
  if (activeSweepKeys.has(jobKey)) {
    logger.debug({ jobKey }, 'Skipping overlapping sweep because a previous run is still active');
    return { skipped: true };
  }

  activeSweepKeys.add(jobKey);

  const taskPromise = (async () => {
    try {
      return await fn();
    } finally {
      activeSweepKeys.delete(jobKey);
    }
  })();

  inFlightSweeps.add(taskPromise);
  try {
    return await taskPromise;
  } finally {
    inFlightSweeps.delete(taskPromise);
  }
}

/**
 * Waits for all currently in-flight background job sweeps to complete up to a timeout.
 *
 * @param {number} [timeoutMs=5000] Maximum wait duration in milliseconds
 * @returns {Promise<void>}
 */
export async function drainActiveSweeps(timeoutMs = 5000) {
  if (inFlightSweeps.size === 0) {
    return;
  }

  logger.info(
    { activeCount: inFlightSweeps.size },
    'Waiting for in-flight background sweeps to finish before shutdown'
  );

  let timer;
  const timeoutPromise = new Promise((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
    timer.unref?.();
  });

  try {
    await Promise.race([Promise.allSettled([...inFlightSweeps]), timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Attempts to acquire a transaction-scoped PostgreSQL advisory lock.
 * Safe for connection poolers operating in transaction mode.
 *
 * @param {object} tx Prisma transaction client
 * @param {number} lockId Unique integer advisory lock identifier
 * @returns {Promise<boolean>} True if lock was acquired
 */
export async function tryAcquireAdvisoryXactLock(tx, lockId) {
  if (typeof tx?.$queryRaw !== 'function') {
    return true;
  }

  const rows = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(${lockId}) AS acquired`;
  return Boolean(rows?.[0]?.acquired);
}

/**
 * Returns the count of currently running tracked sweeps (useful for testing).
 *
 * @returns {number}
 */
export function getActiveSweepCount() {
  return inFlightSweeps.size;
}

export default {
  ADVISORY_LOCK_IDS,
  runTrackedSweep,
  drainActiveSweeps,
  tryAcquireAdvisoryXactLock,
  getActiveSweepCount,
};

