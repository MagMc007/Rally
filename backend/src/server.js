import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { prisma } from './database/client.js';
import { closeSmtpTransporter } from './integrations/smtp/client.js';
import { drainActiveSweeps } from './jobs/coordinator.js';

import { startQueue, stopQueue } from './jobs/queue.js';
import { startEmailWorker } from './jobs/email.job.js';
import { startEventCompletionWorker, stopEventCompletionWorker } from './jobs/event-completion.job.js';
import { startOrderExpirationWorker, stopOrderExpirationWorker } from './jobs/order-expiration.job.js';
import { startPaymentReconcileWorker, stopPaymentReconcileWorker } from './jobs/payment-reconcile.job.js';
import { startRefundWorker, stopRefundWorker } from './jobs/refund.job.js';

let isShuttingDown = false;

const server = app.listen(env.PORT, async () => {
  logger.info(
    {
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
    },
    `Rally backend server listening on port ${env.PORT}`
  );

  // Initialize background job queue and workers
  try {
    await startQueue();
    await startEmailWorker();
    await startEventCompletionWorker();
    await startOrderExpirationWorker();
    await startPaymentReconcileWorker();
    await startRefundWorker();
  } catch (err) {
    logger.error({ err }, 'Failed to start background queue workers');
  }
});

/**
 * Gracefully stops HTTP traffic, drains in-flight background sweeps,
 * closes queue/SMTP/database connections, and exits cleanly.
 *
 * @param {string} signal
 * @param {number} [exitCode=0]
 */
async function gracefulShutdown(signal, exitCode = 0) {
  if (isShuttingDown) {
    logger.warn({ signal }, 'Shutdown already in progress; ignoring duplicate signal');
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown signal received. Closing server connections...');

  // Stop scheduling new background ticks immediately
  stopEventCompletionWorker();
  stopOrderExpirationWorker();
  stopPaymentReconcileWorker();
  stopRefundWorker();

  // Force shutdown after timeout if pending connections hang
  const forceTimer = setTimeout(() => {
    logger.error('Shutdown timed out. Forcing process termination.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  server.close(async () => {
    logger.info('HTTP server closed. Draining active sweeps and background queue...');
    try {
      await drainActiveSweeps(5000);
      await stopQueue();
      closeSmtpTransporter();
      logger.info('Background queue and mail transporter stopped. Disconnecting database client...');
      await prisma.$disconnect();
      clearTimeout(forceTimer);
      logger.info('Database disconnected successfully. Process exiting.');
      process.exit(exitCode);
    } catch (err) {
      clearTimeout(forceTimer);
      logger.error({ err }, 'Error during server shutdown.');
      process.exit(1);
    }
  });

  // Close idle HTTP keep-alive sockets so server.close() resolves promptly
  if (typeof server.closeIdleConnections === 'function') {
    server.closeIdleConnections();
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));
process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));

process.on('unhandledRejection', (reason, promise) => {
  logger.fatal({ reason, promise }, 'Unhandled Promise Rejection detected. Initiating shutdown.');
  gracefulShutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught Exception detected. Initiating emergency shutdown.');
  gracefulShutdown('uncaughtException', 1);
});
