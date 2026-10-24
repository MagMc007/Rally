import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { logger } from '../utils/logger.js';

const isProduction = process.env.NODE_ENV === 'production';
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is missing.');
}

// Driver adapter connection
const adapter = new PrismaPg({ connectionString });

// Single PrismaClient singleton instance
export const prisma = new PrismaClient({
  adapter,
  log: isProduction
    ? [
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ]
    : [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ],
});

// Log Prisma events with appropriate levels
prisma.$on('error', (e) => {
  logger.error({ target: e.target, message: e.message }, 'Prisma Client Error');
});

prisma.$on('warn', (e) => {
  logger.warn({ target: e.target, message: e.message }, 'Prisma Client Warning');
});

if (!isProduction) {
  prisma.$on('query', (e) => {
    logger.debug(
      {
        query: e.query,
        duration: `${e.duration}ms`,
      },
      'Prisma Query'
    );
  });
}

/**
 * Interactive transaction wrapper.
 * Rolls back automatically if `fn` throws.
 *
 * @template T
 * @param {(tx: import('@prisma/client').Prisma.TransactionClient) => Promise<T>} fn
 * @param {object} [options]
 * @param {number} [options.maxWait=5000] Maximum time Prisma Client waits to acquire transaction lock (ms)
 * @param {number} [options.timeout=10000] Maximum time the interactive transaction can run before aborting (ms)
 * @param {import('@prisma/client').Prisma.TransactionIsolationLevel} [options.isolationLevel]
 * @returns {Promise<T>}
 */
export async function withTransaction(fn, options = {}) {
  return prisma.$transaction(
    async (tx) => {
      return await fn(tx);
    },
    {
      maxWait: options.maxWait ?? 5000,
      timeout: options.timeout ?? 10000,
      isolationLevel: options.isolationLevel,
    }
  );
}

export default prisma;
