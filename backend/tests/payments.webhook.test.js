import { describe, it, expect, beforeEach, vi } from 'vitest';
import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  verifyWebhookSignature,
  handleChapaWebhook,
} from '../src/modules/payments/webhook.js';
import { processVerifiedPayment } from '../src/modules/payments/service.js';
import * as paymentRepository from '../src/modules/payments/repository.js';
import * as orderRepository from '../src/modules/orders/repository.js';
import * as chapaClient from '../src/integrations/chapa/client.js';
import * as auditService from '../src/modules/audit/service.js';
import * as ticketService from '../src/modules/tickets/service.js';
import { chapaConfig } from '../src/config/chapa.js';
import { UnauthorizedError, ValidationError } from '../src/utils/errors.js';

vi.mock('../src/modules/payments/repository.js');
vi.mock('../src/modules/orders/repository.js');
vi.mock('../src/integrations/chapa/client.js');
vi.mock('../src/modules/audit/service.js');
vi.mock('../src/modules/tickets/service.js', () => ({
  issueTickets: vi.fn().mockResolvedValue([{ id: 'tk-mock-1', ticketCode: 'RAL-MOCK' }]),
  dispatchOrderTicketEmail: vi.fn().mockResolvedValue({}),
}));
vi.mock('../src/database/client.js', () => ({
  prisma: {},
  withTransaction: vi.fn(async (cb) => {
    const mockTx = {
      order: {
        update: vi.fn().mockResolvedValue({}),
      },
      ticketType: {
        update: vi.fn().mockResolvedValue({}),
      },
    };
    return cb(mockTx);
  }),
}));

describe('Payments Webhook & Idempotency Engine', () => {
  const testSecret = 'test_webhook_secret_key_12345';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('HMAC Signature Verification', () => {
    it('should validate authentic HMAC-SHA256 signatures generated from raw body', () => {
      const rawBody = Buffer.from(JSON.stringify({ event: 'charge.success', tx_ref: 'rally_ref_1' }));
      const validSignature = crypto
        .createHmac('sha256', testSecret)
        .update(rawBody)
        .digest('hex');

      const isValid = verifyWebhookSignature(rawBody, validSignature, testSecret);
      expect(isValid).toBe(true);
    });

    it('should reject tampered or modified payload buffers', () => {
      const originalBody = Buffer.from(JSON.stringify({ amount: 100 }));
      const tamperedBody = Buffer.from(JSON.stringify({ amount: 50 }));
      const originalSignature = crypto
        .createHmac('sha256', testSecret)
        .update(originalBody)
        .digest('hex');

      const isValid = verifyWebhookSignature(tamperedBody, originalSignature, testSecret);
      expect(isValid).toBe(false);
    });

    it('should reject invalid or forged signature strings', () => {
      const rawBody = Buffer.from(JSON.stringify({ event: 'charge.success' }));
      const fakeSignature = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

      const isValid = verifyWebhookSignature(rawBody, fakeSignature, testSecret);
      expect(isValid).toBe(false);
    });

    it('should return false if rawBody or signature is missing', () => {
      expect(verifyWebhookSignature(null, 'sig', testSecret)).toBe(false);
      expect(verifyWebhookSignature(Buffer.from(''), 'sig', testSecret)).toBe(false);
      expect(verifyWebhookSignature(Buffer.from('body'), '', testSecret)).toBe(false);
    });
  });

  describe('handleChapaWebhook', () => {
    it('should reject requests with invalid signatures', async () => {
      const rawBody = Buffer.from(JSON.stringify({ tx_ref: 'rally_ref_1' }));

      await expect(
        handleChapaWebhook({
          rawBody,
          signature: 'invalid_signature_hex',
          payload: { tx_ref: 'rally_ref_1' },
        })
      ).rejects.toThrow(UnauthorizedError);
    });

    it('should reject requests missing transaction reference in payload', async () => {
      const payload = { event: 'charge.success' };
      const rawBody = Buffer.from(JSON.stringify(payload));
      const validSignature = crypto
        .createHmac('sha256', chapaConfig.webhookSecret)
        .update(rawBody)
        .digest('hex');

      await expect(
        handleChapaWebhook({
          rawBody,
          signature: validSignature,
          payload,
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should call server-to-server verification and process fulfillment', async () => {
      const payload = { event: 'charge.success', tx_ref: 'rally_ref_valid' };
      const rawBody = Buffer.from(JSON.stringify(payload));
      const validSignature = crypto
        .createHmac('sha256', chapaConfig.webhookSecret)
        .update(rawBody)
        .digest('hex');

      chapaClient.verifyPayment.mockResolvedValue({
        txRef: 'rally_ref_valid',
        status: 'success',
        amount: '200.00',
        paymentMethod: 'telebirr',
      });

      paymentRepository.lockPaymentByTxRef.mockResolvedValue({
        id: 'pay-1',
        orderId: 'order-1',
        amount: new Prisma.Decimal('200.00'),
        status: 'PENDING',
      });

      orderRepository.lockOrder.mockResolvedValue({
        id: 'order-1',
        userId: 'user-1',
        ticketTypeId: 'tier-1',
        quantity: 2,
        status: 'PENDING',
      });

      orderRepository.lockTicketType.mockResolvedValue({
        id: 'tier-1',
        quantity: 100,
        soldQuantity: 10,
      });

      paymentRepository.getDatabaseTime.mockResolvedValue(new Date());
      paymentRepository.updatePayment.mockResolvedValue({});

      const response = await handleChapaWebhook({
        rawBody,
        signature: validSignature,
        payload,
      });

      expect(response.success).toBe(true);
      expect(chapaClient.verifyPayment).toHaveBeenCalledWith('rally_ref_valid');
      expect(paymentRepository.lockPaymentByTxRef).toHaveBeenCalledWith('rally_ref_valid', expect.anything());
      expect(ticketService.issueTickets).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ id: 'order-1' })
      );
      expect(ticketService.dispatchOrderTicketEmail).toHaveBeenCalledWith(
        expect.objectContaining({ orderId: 'order-1' })
      );
    });
  });

  describe('processVerifiedPayment Idempotency & Edge Cases', () => {
    it('should exit immediately as idempotent no-op when payment is already SUCCESS', async () => {
      paymentRepository.lockPaymentByTxRef.mockResolvedValue({
        id: 'pay-already-done',
        orderId: 'order-1',
        amount: new Prisma.Decimal('100.00'),
        status: 'SUCCESS',
      });

      const result = await processVerifiedPayment({
        txRef: 'rally_done_ref',
        status: 'success',
        amount: '100.00',
      });

      expect(result).toEqual({
        processed: true,
        idempotent: true,
        status: 'SUCCESS',
      });
      expect(orderRepository.lockOrder).not.toHaveBeenCalled();
    });

    it('should reject and fail payment when amount mismatch occurs', async () => {
      paymentRepository.lockPaymentByTxRef.mockResolvedValue({
        id: 'pay-tampered',
        orderId: 'order-1',
        amount: new Prisma.Decimal('500.00'), // Expected 500
        status: 'PENDING',
      });

      const result = await processVerifiedPayment({
        txRef: 'rally_tampered_ref',
        status: 'success',
        amount: '250.00', // Received 250
      });

      expect(result).toEqual({
        processed: false,
        reason: 'AMOUNT_MISMATCH',
      });

      expect(paymentRepository.updatePayment).toHaveBeenCalledWith(
        'pay-tampered',
        { status: 'FAILED' },
        expect.anything()
      );
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PAYMENT_FAILED',
          metadata: expect.objectContaining({ reason: 'AMOUNT_MISMATCH' }),
        }),
        expect.anything()
      );
    });

    it('should mark payment FAILED when Chapa status is not success', async () => {
      paymentRepository.lockPaymentByTxRef.mockResolvedValue({
        id: 'pay-failed-chapa',
        orderId: 'order-1',
        amount: new Prisma.Decimal('100.00'),
        status: 'PENDING',
      });

      const result = await processVerifiedPayment({
        txRef: 'rally_failed_ref',
        status: 'failed',
        amount: '100.00',
      });

      expect(result).toEqual({
        processed: true,
        status: 'FAILED',
      });

      expect(paymentRepository.updatePayment).toHaveBeenCalledWith(
        'pay-failed-chapa',
        { status: 'FAILED' },
        expect.anything()
      );
    });

    it('should rescue a late payment when order was CANCELLED by hold expiry but stock remains', async () => {
      paymentRepository.lockPaymentByTxRef.mockResolvedValue({
        id: 'pay-late-success',
        orderId: 'order-cancelled',
        amount: new Prisma.Decimal('200.00'),
        status: 'PENDING',
      });

      orderRepository.lockOrder.mockResolvedValue({
        id: 'order-cancelled',
        userId: 'user-late',
        ticketTypeId: 'tier-1',
        quantity: 2,
        status: 'CANCELLED',
      });

      orderRepository.lockTicketType.mockResolvedValue({
        id: 'tier-1',
        quantity: 50,
        soldQuantity: 10, // 40 available, plenty of stock
      });

      paymentRepository.getDatabaseTime.mockResolvedValue(new Date());

      const result = await processVerifiedPayment({
        txRef: 'rally_late_ref',
        status: 'success',
        amount: '200.00',
        paymentMethod: 'telebirr',
      });

      expect(result.processed).toBe(true);
      expect(result.rescued).toBe(true);
      expect(result.orderStatus).toBe('PAID');
    });

    it('should flag an overbooked late payment for refund when stock is exhausted', async () => {
      paymentRepository.lockPaymentByTxRef.mockResolvedValue({
        id: 'pay-late-overbooked',
        orderId: 'order-cancelled-2',
        amount: new Prisma.Decimal('200.00'),
        status: 'PENDING',
      });

      orderRepository.lockOrder.mockResolvedValue({
        id: 'order-cancelled-2',
        userId: 'user-unlucky',
        ticketTypeId: 'tier-1',
        quantity: 5,
        status: 'CANCELLED',
      });

      orderRepository.lockTicketType.mockResolvedValue({
        id: 'tier-1',
        quantity: 50,
        soldQuantity: 50, // 0 available, completely sold out!
      });

      paymentRepository.getDatabaseTime.mockResolvedValue(new Date());

      const result = await processVerifiedPayment({
        txRef: 'rally_late_overbooked_ref',
        status: 'success',
        amount: '200.00',
      });

      expect(result.processed).toBe(true);
      expect(result.needsRefund).toBe(true);
      expect(result.orderStatus).toBe('REFUNDED');
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({ status: 'NEEDS_REFUND', reason: 'LATE_PAYMENT_OVERBOOKED' }),
        }),
        expect.anything()
      );
    });
  });
});
