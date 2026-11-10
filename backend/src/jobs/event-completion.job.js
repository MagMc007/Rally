import { batchCompletePastEvents } from '../modules/events/repository.js';
import { registerWorker } from './queue.js';
import { runTrackedSweep } from './coordinator.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const EVENT_COMPLETION_QUEUE_NAME = 'event-completion';
export const EVENT_COMPLETION_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

let intervalTimer = null;

/**
 * Executes a single sweep marking published events whose end time has passed as COMPLETED.
 *
 * @param {Date} [cutoffDate=new Date()]
 * @returns {Promise<{ completedCount: number }>}
 */
export async function runEventCompletionSweep(cutoffDate = new Date()) {
  try {
    const result = await batchCompletePastEvents(cutoffDate);
    if (result.count > 0) {
      logger.info(
        { count: result.count, cutoffDate: cutoffDate.toISOString() },
        'Event completion sweep transitioned past events to COMPLETED'
      );
    } else {
      logger.debug(
        { cutoffDate: cutoffDate.toISOString() },
        'Event completion sweep executed: no expired events found'
      );
    }
    return { completedCount: result.count };
  } catch (error) {
    logger.error(
      { error: error.message, cutoffDate: cutoffDate.toISOString() },
      'Error during event completion sweep execution'
    );
    throw error;
  }
}

/**
 * Worker handler for background queue job invocations.
 *
 * @param {object} [job]
 * @returns {Promise<{ completedCount: number }>}
 */
export async function processEventCompletionJob(job) {
  logger.info({ jobId: job?.id }, 'Processing background event completion job');
  return runTrackedSweep(EVENT_COMPLETION_QUEUE_NAME, () => runEventCompletionSweep());
}

/**
 * Initializes and starts the event completion background worker and periodic schedule.
 *
 * @returns {Promise<void>}
 */
export async function startEventCompletionWorker() {
  if (env.NODE_ENV === 'test') {
    return;
  }

  try {
    await registerWorker(EVENT_COMPLETION_QUEUE_NAME, processEventCompletionJob);
    logger.info('Event completion worker registered successfully with queue engine');
  } catch (error) {
    logger.warn(
      { error: error.message },
      'Could not register event completion queue worker; relying on internal interval timer'
    );
  }

  // Set recurring 15-minute sweep interval as standard background timer
  if (!intervalTimer) {
    intervalTimer = setInterval(async () => {
      try {
        await runTrackedSweep(EVENT_COMPLETION_QUEUE_NAME, () => runEventCompletionSweep());
      } catch (err) {
        logger.error({ error: err.message }, 'Periodic event completion sweep failed');
      }
    }, EVENT_COMPLETION_INTERVAL_MS);

    // Allow node process to terminate cleanly without timer blocking
    intervalTimer.unref();
  }
}

/**
 * Stops the periodic interval timer.
 */
export function stopEventCompletionWorker() {
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
}

export default {
  EVENT_COMPLETION_QUEUE_NAME,
  EVENT_COMPLETION_INTERVAL_MS,
  runEventCompletionSweep,
  processEventCompletionJob,
  startEventCompletionWorker,
  stopEventCompletionWorker,
};
