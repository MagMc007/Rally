import { Resend } from 'resend';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

let resendInstance = null;

/**
 * Retrieves or initializes the singleton Resend client instance.
 *
 * @returns {Resend}
 */
export function getResendClient() {
  if (!resendInstance) {
    resendInstance = new Resend(env.RESEND_API_KEY);
  }
  return resendInstance;
}

/**
 * Overrides the Resend client instance, primarily for unit and integration testing.
 *
 * @param {Resend|null} client - Custom or mocked client instance
 */
export function setResendClient(client) {
  resendInstance = client;
}

/**
 * Sanitizes error messages to prevent sensitive credentials or API keys from being logged.
 *
 * @param {Error|Object|string} error
 * @returns {string}
 */
function sanitizeError(error) {
  if (!error) return 'Unknown error';
  const message = error.message || String(error);
  return message.replace(/re_[a-zA-Z0-9_-]+/g, 're_***');
}

/**
 * Dispatches a transactional email through the Resend API.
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
  const client = getResendClient();

  const recipientList = Array.isArray(to) ? to : [to];

  try {
    const payload = {
      from,
      to: recipientList,
      subject,
      html,
      ...(text ? { text } : {}),
      ...(attachments && attachments.length > 0 ? { attachments } : {}),
    };

    const response = await client.emails.send(payload);

    if (response?.error) {
      const sanitized = sanitizeError(response.error);
      logger.error(
        { error: sanitized, recipient: recipientList, subject },
        'Resend API rejected email dispatch'
      );
      throw new Error(`Email dispatch failed: ${sanitized}`);
    }

    return { id: response?.data?.id };
  } catch (error) {
    const sanitized = sanitizeError(error);
    logger.error(
      { error: sanitized, recipient: recipientList, subject },
      'Failure occurred while dispatching email via Resend'
    );
    throw new Error(`Email dispatch failed: ${sanitized}`);
  }
}
