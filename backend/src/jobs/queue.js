import { PgBoss } from 'pg-boss';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { EMAIL_RETRY_CONFIG } from '../modules/notifications/constants.js';

let bossInstance = null;
const inMemoryWorkers = new Map();
const inMemoryJobs = [];

/**
 * Creates or retrieves the singleton PgBoss queue instance.
 * In test mode, provides an in-memory mock implementation.
 *
 * @returns {PgBoss|Object}
 */
export function getQueue() {
  if (bossInstance) {
    return bossInstance;
  }

  if (env.NODE_ENV === 'test') {
    bossInstance = createInMemoryQueue();
    return bossInstance;
  }

  // Parse direct PostgreSQL URL for session-level locks and explicit TLS configuration
  const connectionString = env.DIRECT_URL || env.DATABASE_URL;
  const dbUrl = new URL(connectionString);

  bossInstance = new PgBoss({
    host: dbUrl.hostname,
    port: Number(dbUrl.port) || 5432,
    database: dbUrl.pathname.replace(/^\//, ''),
    user: decodeURIComponent(dbUrl.username),
    password: decodeURIComponent(dbUrl.password),
    ssl: {
      rejectUnauthorized: false,
    },
    schema: 'pgboss',
    archiveFailedJobsEvery: '1 hour',
    deleteAfterDays: 7,
  });

  bossInstance.on('error', (err) => {
    logger.error({ error: err.message }, 'Background job queue error');
  });

  return bossInstance;
}

/**
 * Overrides the active queue instance (used for testing).
 *
 * @param {Object|null} customQueue
 */
export function setQueue(customQueue) {
  bossInstance = customQueue;
}

/**
 * In-memory queue stub for unit and integration testing without database dependencies.
 */
function createInMemoryQueue() {
  return {
    async start() {
      return this;
    },
    async stop() {
      inMemoryWorkers.clear();
      inMemoryJobs.length = 0;
    },
    async send(name, data, options = {}) {
      const job = {
        id: `mock-job-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name,
        data,
        options,
      };
      inMemoryJobs.push(job);

      // If a worker is registered in test mode, trigger handler asynchronously
      const worker = inMemoryWorkers.get(name);
      if (worker) {
        setTimeout(async () => {
          try {
            await worker(job);
          } catch (err) {
            logger.debug({ error: err.message, jobId: job.id }, 'In-memory job handler reported error');
          }
        }, 0);
      }

      return job.id;
    },
    async createQueue(name) {
      return name;
    },
    async work(name, handler) {
      inMemoryWorkers.set(name, handler);
      return name;
    },
    getInMemoryJobs() {
      return inMemoryJobs;
    },
  };
}

/**
 * Initializes and starts the background job queue engine.
 *
 * @returns {Promise<void>}
 */
export async function startQueue() {
  const queue = getQueue();
  try {
    await queue.start();
    logger.info('Background job queue engine initialized successfully');
  } catch (error) {
    logger.error({ error: error.message }, 'Failed to start background job queue');
    throw error;
  }
}

/**
 * Gracefully shuts down and drains active jobs in the queue.
 *
 * @returns {Promise<void>}
 */
export async function stopQueue() {
  if (bossInstance) {
    try {
      await bossInstance.stop();
      logger.info('Background job queue drained and stopped cleanly');
    } catch (error) {
      logger.error({ error: error.message }, 'Error stopping background job queue');
    } finally {
      bossInstance = null;
    }
  }
}

/**
 * Enqueues a payload to a target queue with retry backoff configuration.
 *
 * @param {string} queueName
 * @param {Object} payload
 * @param {Object} [options={}]
 * @returns {Promise<string>} Job ID
 */
export async function enqueueJob(queueName, payload, options = {}) {
  const queue = getQueue();

  const defaultOptions = {
    retryLimit: EMAIL_RETRY_CONFIG.MAX_ATTEMPTS,
    retryDelay: EMAIL_RETRY_CONFIG.INITIAL_DELAY_SECONDS,
    retryBackoff: true,
    expireInSeconds: 300,
    ...options,
  };

  return await queue.send(queueName, payload, defaultOptions);
}

/**
 * Registers a worker handler for a specific queue topic.
 * Ensures the queue exists in pg-boss before listening to avoid missing queue errors.
 *
 * @param {string} queueName
 * @param {Function} handler - Worker function receiving job payload
 * @returns {Promise<void>}
 */
export async function registerWorker(queueName, handler) {
  const queue = getQueue();

  if (typeof queue.createQueue === 'function') {
    try {
      await queue.createQueue(queueName);
    } catch (err) {
      logger.debug({ queueName, error: err.message }, 'Queue already created or ensured');
    }
  }

  await queue.work(queueName, handler);
}
