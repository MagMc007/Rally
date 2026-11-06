import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { prisma } from './database/client.js';

import { startQueue, stopQueue } from './jobs/queue.js';
import { startEmailWorker } from './jobs/email.job.js';
import { startEventCompletionWorker, stopEventCompletionWorker } from './jobs/event-completion.job.js';
import { startOrderExpirationWorker, stopOrderExpirationWorker } from './jobs/order-expiration.job.js';
import { startPaymentReconcileWorker, stopPaymentReconcileWorker } from './jobs/payment-reconcile.job.js';
import { startRefundWorker, stopRefundWorker } from './jobs/refund.job.js';

const server = app.listen(env.PORT, async () => {
  logger.info(
    {
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
    },
    `🚀 Rally backend server listening on port ${env.PORT}`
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

// Graceful shutdown handler
async function gracefulShutdown(signal) {
  logger.info({ signal }, 'Graceful shutdown signal received. Closing server connections...');

  server.close(async () => {
    logger.info('HTTP server closed. Draining background queue...');
    try {
      stopEventCompletionWorker();
      stopOrderExpirationWorker();
      stopPaymentReconcileWorker();
      stopRefundWorker();
      await stopQueue();
      logger.info('Background queue stopped. Disconnecting database client...');
      await prisma.$disconnect();
      logger.info('Database disconnected successfully. Process exiting.');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during server shutdown.');
      process.exit(1);
    }
  });

  // Force shutdown after timeout if pending connections hang
  setTimeout(() => {
    logger.error('Shutdown timed out. Forcing process termination.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason, promise) => {
  logger.fatal({ reason, promise }, 'Unhandled Promise Rejection detected.');
});

process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught Exception detected. Initiating emergency shutdown.');
  process.exit(1);
});
