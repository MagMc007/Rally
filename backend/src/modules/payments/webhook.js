import crypto from 'node:crypto';
import { chapaConfig } from '../../config/chapa.js';
import * as chapaClient from '../../integrations/chapa/client.js';
import * as paymentService from './service.js';
import { UnauthorizedError, ValidationError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

/**
 * Validates the authenticity of an incoming Chapa webhook request by verifying its HMAC-SHA256 signature.
 * Uses timing-safe buffer comparison to prevent side-channel timing attacks.
 *
 * @param {Buffer|string} rawBody Unmodified byte buffer of the request body
 * @param {string} signature Signature provided in the x-chapa-signature header
 * @param {string} [secret=chapaConfig.webhookSecret] Configured webhook secret
 * @returns {boolean} True if the signature matches cryptographically
 */
export function verifyWebhookSignature(rawBody, signature, secret = chapaConfig.webhookSecret) {
  if (!rawBody || !signature || !secret) {
    return false;
  }

  try {
    const computedSignature = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    const expectedBuffer = Buffer.from(computedSignature, 'utf8');
    const providedBuffer = Buffer.from(signature, 'utf8');

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
  } catch (error) {
    logger.warn({ error: error.message }, 'Failed during webhook HMAC signature evaluation');
    return false;
  }
}

/**
 * Orchestrates verification and idempotent fulfillment of incoming Chapa webhook callbacks.
 * Enforces cryptographic signature verification, performs an out-of-transaction verification
 * call directly to Chapa, and passes verified data to the fulfillment engine.
 *
 * @param {object} params
 * @param {Buffer|string} params.rawBody Captured raw body buffer
 * @param {string} params.signature Signature header from Chapa
 * @param {object} params.payload Parsed webhook request body
 * @returns {Promise<{ success: boolean, result: object }>}
 */
export async function handleChapaWebhook({ rawBody, signature, payload }) {
  // 1. Cryptographic HMAC-SHA256 signature validation
  const isValid = verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    logger.warn('Rejected Chapa webhook due to invalid or missing HMAC signature');
    throw new UnauthorizedError('Invalid webhook signature');
  }

  // 2. Extract transaction reference
  const txRef = payload?.tx_ref || payload?.trx_ref;
  if (!txRef) {
    throw new ValidationError('Webhook payload does not contain a valid transaction reference');
  }

  logger.info({ txRef, event: payload?.event }, 'Received authentic Chapa webhook notification');

  // 3. Independent server-to-server verification check (outside DB transaction)
  const verifiedData = await chapaClient.verifyPayment(txRef);

  // 4. Transactional idempotent processing
  const processingResult = await paymentService.processVerifiedPayment(verifiedData);

  return {
    success: true,
    result: processingResult,
  };
}

export default {
  verifyWebhookSignature,
  handleChapaWebhook,
};
