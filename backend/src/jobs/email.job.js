import { renderEmail } from '../modules/notifications/renderer.js';
import { sendMail } from '../integrations/smtp/client.js';
import { updateStatus, findById } from '../modules/notifications/repository.js';
import {
  EMAIL_QUEUE_NAME,
  EMAIL_RETRY_CONFIG,
  NOTIFICATION_STATUS,
} from '../modules/notifications/constants.js';
import { registerWorker } from './queue.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

/**
 * Strips sensitive keys, credentials or passwords from error messages before logging or persistence.
 *
 * @param {*} err
 * @returns {string}
 */
function sanitizeErrorMessage(err) {
  if (!err) return 'Unknown notification dispatch error';
  let raw = err.message || String(err);
  if (env.EMAIL_PASS) {
    raw = raw.split(env.EMAIL_PASS).join('***');
  }
  return raw;
}

/**
 * Processes a single background email job: renders the template, dispatches
 * via the email provider, and updates delivery tracking in the database.
 * Handles both single job objects and pg-boss v12 batch job arrays.
 *
 * @param {Object|Array} job - Queue job object or batch array
 * @returns {Promise<{ success: boolean, messageId?: string }>}
 */
export async function processEmailJob(job) {
  const actualJob = Array.isArray(job) ? job[0] : job;
  const { notificationLogId, template, to, data = {}, attachments = [] } = actualJob?.data || {};

  logger.info(
    { jobId: actualJob?.id, template, recipient: to, notificationLogId },
    'Processing outbound email notification job'
  );

  let currentLog = null;
  let attemptsCount = 1;

  if (notificationLogId) {
    try {
      currentLog = await findById(notificationLogId);
      if (currentLog) {
        attemptsCount = (currentLog.attempts || 0) + 1;
        await updateStatus(notificationLogId, { attempts: attemptsCount });
      }
    } catch (dbErr) {
      logger.warn(
        { error: dbErr.message, notificationLogId },
        'Could not update notification log attempt counter before dispatch'
      );
    }
  }

  try {
    // 1. Render template with automatic HTML escaping and plain-text generation
    const { subject, html, text } = renderEmail(template, data);

    // 2. Dispatch email via provider
    const sendResult = await sendMail({
      to,
      subject,
      html,
      text,
      attachments,
    });

    // 3. Mark delivery success in notification log
    if (notificationLogId) {
      await updateStatus(notificationLogId, {
        status: NOTIFICATION_STATUS.SENT,
        sentAt: new Date(),
        error: null,
      });
    }

    logger.info(
      { jobId: actualJob?.id, messageId: sendResult.id, recipient: to, template },
      'Email notification successfully dispatched'
    );

    return { success: true, messageId: sendResult.id };
  } catch (error) {
    const sanitizedError = sanitizeErrorMessage(error);
    const isExhausted = attemptsCount >= EMAIL_RETRY_CONFIG.MAX_ATTEMPTS;

    if (notificationLogId) {
      try {
        await updateStatus(notificationLogId, {
          status: isExhausted ? NOTIFICATION_STATUS.FAILED : NOTIFICATION_STATUS.PENDING,
          error: sanitizedError,
          attempts: attemptsCount,
        });
      } catch (logErr) {
        logger.error(
          { error: logErr.message, notificationLogId },
          'Failed to update notification log failure state'
        );
      }
    }

    if (isExhausted) {
      logger.error(
        {
          jobId: actualJob?.id,
          recipient: to,
          template,
          attempts: attemptsCount,
          error: sanitizedError,
        },
        'Email notification permanently failed: maximum retry attempts exhausted'
      );
    } else {
      logger.warn(
        {
          jobId: actualJob?.id,
          recipient: to,
          template,
          attempt: attemptsCount,
          maxAttempts: EMAIL_RETRY_CONFIG.MAX_ATTEMPTS,
          error: sanitizedError,
        },
        'Email notification attempt failed, scheduling backoff retry'
      );
    }

    // Re-throw to allow queue engine to schedule retry backoff
    throw new Error(sanitizedError);
  }
}

/**
 * Registers and starts the background email worker consumer.
 *
 * @returns {Promise<void>}
 */
export async function startEmailWorker() {
  await registerWorker(EMAIL_QUEUE_NAME, processEmailJob);
  logger.info(`Background worker registered for topic: ${EMAIL_QUEUE_NAME}`);
}
