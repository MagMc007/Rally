import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import { handlePayoutWebhook } from '../src/modules/organizer/webhook.js';
import * as organizerService from '../src/modules/organizer/service.js';
import { chapaConfig } from '../src/config/chapa.js';
import { UnauthorizedError, ValidationError } from '../src/utils/errors.js';

describe('Organizer Payout Webhook Handler', () => {
  const secret = 'test-webhook-secret';

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(chapaConfig, 'webhookSecret', 'get').mockReturnValue(secret);
  });

  function createSignature(payloadString) {
    return crypto.createHmac('sha256', secret).update(Buffer.from(payloadString, 'utf8')).digest('hex');
  }

  it('should reject webhook request if HMAC signature is invalid', async () => {
    const rawBody = Buffer.from(JSON.stringify({ reference: 'PO-123' }), 'utf8');
    const invalidSignature = 'invalid-hex-signature-1234567890abcdef1234567890abcdef1234567890abcdef';

    await expect(
      handlePayoutWebhook({
        rawBody,
        signature: invalidSignature,
        payload: { reference: 'PO-123' },
      })
    ).rejects.toThrowError(UnauthorizedError);
  });

  it('should reject webhook request if payload has no payout reference', async () => {
    const payload = { event: 'transfer.success' };
    const rawBodyString = JSON.stringify(payload);
    const signature = createSignature(rawBodyString);

    await expect(
      handlePayoutWebhook({
        rawBody: Buffer.from(rawBodyString, 'utf8'),
        signature,
        payload,
      })
    ).rejects.toThrowError(ValidationError);
  });

  it('should verify signature and process authentic payout webhook', async () => {
    const payload = { reference: 'PO-20261109-XYZ', event: 'transfer.success' };
    const rawBodyString = JSON.stringify(payload);
    const signature = createSignature(rawBodyString);

    vi.spyOn(organizerService, 'processPayoutWebhook').mockResolvedValueOnce({
      status: 'COMPLETED',
      payout: { id: 'p-1', status: 'COMPLETED' },
    });

    const result = await handlePayoutWebhook({
      rawBody: Buffer.from(rawBodyString, 'utf8'),
      signature,
      payload,
    });

    expect(result.success).toBe(true);
    expect(result.result.status).toBe('COMPLETED');
    expect(organizerService.processPayoutWebhook).toHaveBeenCalledWith(payload);
  });
});

