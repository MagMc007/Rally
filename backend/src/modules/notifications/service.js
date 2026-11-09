import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import {
  NOTIFICATION_TEMPLATES,
  NOTIFICATION_TYPES,
  NOTIFICATION_STATUS,
  EMAIL_QUEUE_NAME,
} from './constants.js';
import { createLog, findExistingLog } from './repository.js';
import { renderEmail } from './renderer.js';
import { enqueueJob } from '../../jobs/queue.js';

/**
 * Asynchronously enqueues a transactional notification into the background job queue.
 * Performs deduplication checks when applicable (e.g. for event reminders) and returns
 * immediately without blocking the calling thread.
 *
 * @param {Object} options
 * @param {string|string[]} options.to - Recipient email address(es)
 * @param {string} options.template - Template key from NOTIFICATION_TEMPLATES
 * @param {Object} [options.data={}] - Template payload
 * @param {string} [options.userId] - Optional recipient user UUID
 * @param {string} [options.entityId] - Associated domain entity UUID
 * @param {string} [options.type] - Notification category type
 * @param {Array<Object>} [options.attachments=[]] - Optional email attachments
 * @returns {Promise<{ enqueued: boolean, skipped?: boolean, reason?: string, jobId?: string, notificationLogId?: string }>}
 */
export async function enqueueNotification({
  to,
  template,
  data = {},
  userId = null,
  entityId = null,
  type = null,
  attachments = [],
}) {
  const recipient = Array.isArray(to) ? to.join(', ') : to;

  // 1. Deduplication check if already recorded
  if (userId && entityId && type) {
    const existing = await findExistingLog({ userId, entityId, type });
    if (existing) {
      logger.info(
        { userId, entityId, type, existingLogId: existing.id },
        'Duplicate notification suppressed by deduplication filter'
      );
      return {
        enqueued: false,
        skipped: true,
        reason: 'Duplicate notification suppressed',
        notificationLogId: existing.id,
      };
    }
  }

  // 2. Generate subject preview for auditing
  let subject = 'Rally Notification';
  try {
    const rendered = renderEmail(template, data);
    subject = rendered.subject;
  } catch (err) {
    logger.warn({ template, error: err.message }, 'Failed to compute subject for notification log');
  }

  // 3. Persist PENDING notification log
  const log = await createLog({
    userId,
    type: type || template.toUpperCase(),
    entityId,
    recipient,
    subject,
    template,
    status: NOTIFICATION_STATUS.PENDING,
  });

  // 4. Enqueue background job
  const jobId = await enqueueJob(EMAIL_QUEUE_NAME, {
    notificationLogId: log.id,
    template,
    to,
    data,
    attachments,
  });

  logger.debug(
    { jobId, notificationLogId: log.id, template, recipient },
    'Notification job successfully enqueued'
  );

  return {
    enqueued: true,
    jobId,
    notificationLogId: log.id,
  };
}

/**
 * Domain-specific notification dispatchers. Every function here pushes to the background
 * queue and returns instantly.
 */
export const notify = {
  /**
   * Notifies system administrators that a new organizer verification application was submitted.
   */
  async organizerApplicationReceivedAdmin(data) {
    return enqueueNotification({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      template: NOTIFICATION_TEMPLATES.ORGANIZER_APPLICATION_RECEIVED_ADMIN,
      type: NOTIFICATION_TYPES.ORGANIZER_APPLICATION_ADMIN,
      entityId: data.applicationId || null,
      data,
    });
  },

  /**
   * Notifies an applicant that their organizer application was approved.
   */
  async organizerApproved(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      template: NOTIFICATION_TEMPLATES.ORGANIZER_APPROVED,
      type: NOTIFICATION_TYPES.ORGANIZER_APPROVED,
      data,
    });
  },

  /**
   * Notifies an applicant that their organizer application was rejected.
   */
  async organizerRejected(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      template: NOTIFICATION_TEMPLATES.ORGANIZER_REJECTED,
      type: NOTIFICATION_TYPES.ORGANIZER_REJECTED,
      data,
    });
  },

  /**
   * Notifies an organizer when their event is created.
   */
  async eventCreated(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      entityId: data.eventId || null,
      template: NOTIFICATION_TEMPLATES.EVENT_CREATED,
      type: NOTIFICATION_TYPES.EVENT_CREATED,
      data,
    });
  },

  /**
   * Sends order receipt and confirmation to the ticket buyer.
   */
  async orderConfirmation(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      entityId: data.orderId || null,
      template: NOTIFICATION_TEMPLATES.ORDER_CONFIRMATION,
      type: NOTIFICATION_TYPES.ORDER_CONFIRMATION,
      data,
    });
  },

  /**
   * Delivers a digital ticket containing a scannable check-in QR code.
   */
  async ticketEmail(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      entityId: data.ticketId || null,
      template: NOTIFICATION_TEMPLATES.TICKET_EMAIL,
      type: NOTIFICATION_TYPES.TICKET_DELIVERY,
      attachments: data.attachments || [],
      data,
    });
  },

  /**
   * Updates a customer on the status of a requested refund.
   */
  async refundStatus(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      entityId: data.orderId || null,
      template: NOTIFICATION_TEMPLATES.REFUND_STATUS,
      type: NOTIFICATION_TYPES.REFUND_STATUS,
      data,
    });
  },

  /**
   * Informs a waitlisted user that a ticket spot is available to claim.
   */
  async waitlistAvailable(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      entityId: data.waitlistId || null,
      template: NOTIFICATION_TEMPLATES.WAITLIST_AVAILABLE,
      type: NOTIFICATION_TYPES.WAITLIST_AVAILABLE,
      data,
    });
  },

  /**
   * Dispatches an upcoming event reminder with deduplication enforcement (Gap G12).
   */
  async eventReminder(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId,
      entityId: data.eventId,
      template: NOTIFICATION_TEMPLATES.EVENT_REMINDER,
      type: NOTIFICATION_TYPES.EVENT_REMINDER,
      data,
    });
  },

  /**
   * Alerts attendees that an event has been cancelled.
   */
  async eventCancelled(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      entityId: data.eventId || null,
      template: NOTIFICATION_TEMPLATES.EVENT_CANCELLED,
      type: NOTIFICATION_TYPES.EVENT_CANCELLED,
      data,
    });
  },

  /**
   * Confirms a settlement payout disbursement to an organizer.
   */
  async organizerPayout(data) {
    return enqueueNotification({
      to: data.to,
      userId: data.userId || null,
      entityId: data.payoutId || null,
      template: NOTIFICATION_TEMPLATES.ORGANIZER_PAYOUT,
      type: NOTIFICATION_TYPES.ORGANIZER_PAYOUT,
      data,
    });
  },
};
