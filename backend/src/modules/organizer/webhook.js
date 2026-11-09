import { verifyWebhookSignature } from '../payments/webhook.js';
import * as organizerService from './service.js';
import { UnauthorizedError, ValidationError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

/**
 * Handles incoming payout webhook notifications from the payment gateway.
 * Enforces cryptographic HMAC-SHA256 signature verification and passes the payload
 * to the organizer service for idempotent processing.
 *
 * @param {object} params
 * @param {Buffer|string} params.rawBody Captured raw body byte buffer
 * @param {string} params.signature Signature header from gateway
 * @param {object} params.payload Parsed webhook body
 * @returns {Promise<{ success: boolean, result: object }>}
 */
export async function handlePayoutWebhook({ rawBody, signature, payload }) {
  const isValid = verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    logger.warn('Rejected payout webhook due to invalid or missing HMAC signature');
    throw new UnauthorizedError('Invalid webhook signature');
  }

  const reference = payload?.reference || payload?.tx_ref || payload?.payoutReference;
  if (!reference) {
    throw new ValidationError('Webhook payload does not contain a valid payout reference');
  }

  logger.info({ reference, event: payload?.event }, 'Received authentic payout webhook notification');

  const result = await organizerService.processPayoutWebhook(payload);

  return {
    success: true,
    result,
  };
}

export default {
  handlePayoutWebhook,
};

