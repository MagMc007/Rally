import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

let transporterInstance = null;

/**
 * Retrieves or initializes the singleton Nodemailer SMTP transporter instance.
 *
 * @returns {nodemailer.Transporter}
 */
export function getSmtpTransporter() {
  if (!transporterInstance) {
    transporterInstance = nodemailer.createTransport({
      host: env.EMAIL_HOST,
      port: env.EMAIL_PORT,
      secure: env.EMAIL_SECURE,
      auth: {
        user: env.EMAIL_USER,
        pass: env.EMAIL_PASS,
      },
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transporterInstance;
}

/**
 * Closes the pooled SMTP transporter and releases open sockets during shutdown.
 */
export function closeSmtpTransporter() {
  if (transporterInstance) {
    if (typeof transporterInstance.close === 'function') {
      transporterInstance.close();
    }
    transporterInstance = null;
  }
}

/**
 * Overrides the SMTP transporter instance, primarily for unit testing and mocking.
 *
 * @param {nodemailer.Transporter|null} transporter
 */
export function setSmtpTransporter(transporter) {
  transporterInstance = transporter;
}

/**
 * Verifies SMTP server connectivity and authentication credentials.
 *
 * @returns {Promise<boolean>}
 */
export async function verifySmtpConnection() {
  const transporter = getSmtpTransporter();
  try {
    await transporter.verify();
    logger.info({ host: env.EMAIL_HOST, port: env.EMAIL_PORT }, 'SMTP server connection verified successfully');
    return true;
  } catch (error) {
    logger.error({ error: error.message, host: env.EMAIL_HOST }, 'Failed to verify SMTP server connection');
    throw error;
  }
}

/**
 * Sanitizes error messages to prevent sensitive credentials or passwords from being logged.
 *
 * @param {Error|Object|string} error
 * @returns {string}
 */
function sanitizeError(error) {
  if (!error) return 'Unknown error';
  let message = error.message || String(error);
  if (env.EMAIL_PASS) {
    message = message.split(env.EMAIL_PASS).join('***');
  }
  return message;
}

/**
 * Dispatches a transactional email through Google SMTP / Nodemailer.
 *
 * @param {Object} options
 * @param {string|string[]} options.to - Recipient email address or list of addresses
 * @param {string} options.subject - Email subject line
 * @param {string} options.html - HTML email body content
 * @param {string} [options.text] - Plain text email body fallback
 * @param {string} [options.from] - Sender email address (defaults to configured EMAIL_FROM)
 * @param {Array<Object>} [options.attachments] - Optional file attachments
 * @returns {Promise<{ id: string }>}
 */
export async function sendMail({ to, subject, html, text, from = env.EMAIL_FROM, attachments = [] }) {
  const transporter = getSmtpTransporter();
  const recipientList = Array.isArray(to) ? to.join(', ') : to;

  try {
    const mailOptions = {
      from,
      to: recipientList,
      subject,
      html,
      ...(text ? { text } : {}),
      ...(attachments && attachments.length > 0 ? { attachments } : {}),
    };

    const info = await transporter.sendMail(mailOptions);

    logger.info(
      { messageId: info.messageId, recipient: recipientList, subject },
      'Email successfully sent via SMTP'
    );

    return { id: info.messageId };
  } catch (error) {
    const sanitized = sanitizeError(error);
    logger.error(
      { error: sanitized, recipient: recipientList, subject },
      'Failure occurred while dispatching email via SMTP'
    );
    throw new Error(`Email dispatch failed: ${sanitized}`);
  }
}

