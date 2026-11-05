import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  initializePayment,
  verifyPayment,
  refundPayment,
  setFetchOverride,
  sanitizeChapaError,
  ChapaApiError,
} from '../src/integrations/chapa/client.js';

describe('Chapa API Integration Client', () => {
  beforeEach(() => {
    setFetchOverride(null);
    vi.restoreAllMocks();
  });

  describe('Credential Sanitization', () => {
    it('should sanitize test and live Chapa secret keys', () => {
      const rawError = 'Failed authentication with CHASECK_TEST-abcdef123456789 and Bearer secret-token-xyz';
      const sanitized = sanitizeChapaError(rawError);
      expect(sanitized).toBe('Failed authentication with CHASECK_*** and Bearer ***');
    });

    it('should handle undefined or null errors gracefully', () => {
      expect(sanitizeChapaError(null)).toBe('Unknown payment gateway error');
    });
  });

  describe('initializePayment', () => {
    it('should validate required parameters before network dispatch', async () => {
      await expect(
        initializePayment({ amount: 0, email: 'user@test.com', txRef: 'ref-1' })
      ).rejects.toThrow(ChapaApiError);

      await expect(
        initializePayment({ amount: 100, email: '', txRef: 'ref-1' })
      ).rejects.toThrow(ChapaApiError);

      await expect(
        initializePayment({ amount: 100, email: 'user@test.com', txRef: '' })
      ).rejects.toThrow(ChapaApiError);
    });

    it('should send correct payload and return checkout URL on success', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'Hosted Link',
          status: 'success',
          data: {
            checkout_url: 'https://checkout.chapa.co/checkout/payment/mock-checkout-hash',
          },
        }),
      });

      setFetchOverride(mockFetch);

      const result = await initializePayment({
        amount: 250.5,
        email: 'buyer@example.com',
        firstName: 'Abebe',
        lastName: 'Bikila',
        txRef: 'rally_order_123_abc',
        customization: {
          title: 'Marathon Ticket',
          description: 'Standard tier entry',
        },
      });

      expect(result.checkoutUrl).toBe('https://checkout.chapa.co/checkout/payment/mock-checkout-hash');
      expect(mockFetch).toHaveBeenCalledTimes(1);

      const [calledUrl, calledOptions] = mockFetch.mock.calls[0];
      expect(calledUrl).toContain('/payments/hosted');
      expect(calledOptions.method).toBe('POST');

      const parsedBody = JSON.parse(calledOptions.body);
      expect(parsedBody.amount).toBe('25050');
      expect(parsedBody.currency).toBe('ETB');
      expect(parsedBody.email).toBe('buyer@example.com');
      expect(parsedBody.first_name).toBe('Abebe');
      expect(parsedBody.last_name).toBe('Bikila');
      expect(parsedBody.tx_ref).toBe('rally_order_123_abc');
      expect(parsedBody.customization.title).toBe('Marathon Ticket');
    });

    it('should throw ChapaApiError when gateway returns non-200 HTTP status', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'Invalid transaction reference format with key CHASECK_TEST-123456',
          status: 'failed',
        }),
      });

      setFetchOverride(mockFetch);

      await expect(
        initializePayment({
          amount: 100,
          email: 'buyer@example.com',
          txRef: 'invalid_ref',
        })
      ).rejects.toThrow('Payment gateway error: Invalid transaction reference format with key CHASECK_***');
    });

    it('should throw 504 timeout error when gateway exceeds timeout duration', async () => {
      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';

      const mockFetch = vi.fn().mockRejectedValue(abortError);
      setFetchOverride(mockFetch);

      await expect(
        initializePayment({
          amount: 100,
          email: 'buyer@example.com',
          txRef: 'timeout_ref',
        })
      ).rejects.toMatchObject({
        statusCode: 504,
        code: 'PAYMENT_GATEWAY_TIMEOUT',
      });
    });
  });

  describe('verifyPayment', () => {
    it('should reject verification if txRef is missing', async () => {
      await expect(verifyPayment('')).rejects.toThrow(ChapaApiError);
    });

    it('should query verification endpoint and return standardized payment record', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'Payment details',
          status: 'success',
          data: {
            first_name: 'Abebe',
            last_name: 'Bikila',
            email: 'buyer@example.com',
            currency: 'ETB',
            amount: 50000,
            charge: 17.5,
            mode: 'test',
            method: 'telebirr',
            type: 'C2B',
            status: 'success',
            reference: 'chapa_ref_998877',
            tx_ref: 'rally_order_456_def',
          },
        }),
      });

      setFetchOverride(mockFetch);

      const verification = await verifyPayment('rally_order_456_def');

      expect(verification).toEqual({
        status: 'success',
        amount: '500.00',
        currency: 'ETB',
        paymentMethod: 'telebirr',
        reference: 'chapa_ref_998877',
        txRef: 'rally_order_456_def',
        raw: expect.any(Object),
      });

      const [calledUrl, calledOptions] = mockFetch.mock.calls[0];
      expect(calledUrl).toContain('/payments/rally_order_456_def/verify');
      expect(calledOptions.method).toBe('GET');
    });

    it('should handle failed verification response from Chapa', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'Payment details',
          status: 'success',
          data: {
            status: 'failed',
            amount: 50000,
            currency: 'ETB',
            tx_ref: 'rally_failed_order',
          },
        }),
      });

      setFetchOverride(mockFetch);

      const verification = await verifyPayment('rally_failed_order');
      expect(verification.status).toBe('failed');
      expect(verification.amount).toBe('500.00');
    });
  });

  describe('refundPayment', () => {
    it('should validate transaction reference before submitting refund', async () => {
      await expect(refundPayment({ txRef: '' })).rejects.toThrow(ChapaApiError);
    });

    it('should dispatch refund payload to Chapa', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'Refund queued',
          status: 'success',
          data: {
            tx_ref: 'rally_ref_refund',
            status: 'pending',
          },
        }),
      });

      setFetchOverride(mockFetch);

      const result = await refundPayment({
        txRef: 'rally_ref_refund',
        amount: 250,
        reason: 'Event rescheduled',
      });

      expect(result).toBeDefined();
      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [, calledOptions] = mockFetch.mock.calls[0];
      expect(calledOptions.method).toBe('POST');
      const body = JSON.parse(calledOptions.body);
      expect(body.tx_ref).toBe('rally_ref_refund');
      expect(body.amount).toBe('25000');
      expect(body.reason).toBe('Event rescheduled');
    });
  });
});
