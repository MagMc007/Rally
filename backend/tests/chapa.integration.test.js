import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  initializePayment,
  verifyPayment,
  refundPayment,
  transferToBank,
  verifyTransfer,
  setFetchOverride,
  sanitizeChapaError,
  ChapaApiError,
} from '../src/integrations/chapa/client.js';
import { chapaConfig } from '../src/config/chapa.js';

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
      expect(parsedBody.return_url).toBe(chapaConfig.returnUrl);
    });

    it('should send an explicit returnUrl instead of the configured default', async () => {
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

      const perOrderReturnUrl =
        'http://localhost:3000/orders/order-uuid-1?checkout=returned';

      await initializePayment({
        amount: 100,
        email: 'buyer@example.com',
        txRef: 'rally_order_override',
        returnUrl: perOrderReturnUrl,
      });

      const parsedBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(parsedBody.return_url).toBe(perOrderReturnUrl);
      expect(parsedBody.return_url).not.toBe(chapaConfig.returnUrl);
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

  describe('transferToBank (Chapa v2 Nested Account Payload)', () => {
    it('should format outgoing transfer payload with nested account structure and merchant_reference', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'Transfer queued',
          status: 'success',
          data: {
            merchant_reference: 'ref-1791192600',
            status: 'pending',
            id: 'CHAPA-TRANSFER-999',
          },
        }),
      });

      setFetchOverride(mockFetch);

      const result = await transferToBank({
        amount: '1500.00',
        currency: 'ETB',
        accountName: 'Abebe Bikila',
        accountNumber: '100012345678',
        bankCode: 'cbe',
        bankName: 'Commercial Bank of Ethiopia',
        reference: 'ref-1791192600',
        reason: 'Vendor payout',
        meta: { batch: 'OCT-01' },
      });

      expect(result.status).toBe('pending');
      expect(result.reference).toBe('ref-1791192600');
      expect(result.gatewayReference).toBe('CHAPA-TRANSFER-999');

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [calledUrl, calledOptions] = mockFetch.mock.calls[0];
      expect(calledUrl).toContain('/transfers');
      expect(calledOptions.method).toBe('POST');
      expect(calledOptions.headers['Idempotency-Key']).toBe('ref-1791192600');

      const body = JSON.parse(calledOptions.body);
      expect(body.amount).toBe(1500);
      expect(body.currency).toBe('ETB');
      expect(body.merchant_reference).toBe('ref-1791192600');
      expect(body.reason).toBe('Vendor payout');
      expect(body.meta).toEqual({ batch: 'OCT-01' });

      // Assert nested account object matches Chapa documentation exactly
      expect(body.account).toEqual({
        account_number: '100012345678',
        account_name: 'Abebe Bikila',
        bank_slug: 'cbe',
        bank_name: 'Commercial Bank of Ethiopia',
      });
    });

    it('should validate required transfer arguments before network call', async () => {
      await expect(
        transferToBank({ amount: 0, accountName: 'Name', accountNumber: '1234', reference: 'ref' })
      ).rejects.toThrow(ChapaApiError);

      await expect(
        transferToBank({ amount: 100, accountName: '', accountNumber: '1234', reference: 'ref' })
      ).rejects.toThrow(ChapaApiError);

      await expect(
        transferToBank({ amount: 100, accountName: 'Name', accountNumber: '', reference: 'ref' })
      ).rejects.toThrow(ChapaApiError);

      await expect(
        transferToBank({ amount: 100, accountName: 'Name', accountNumber: '1234', reference: '' })
      ).rejects.toThrow(ChapaApiError);
    });
  });

  describe('verifyTransfer', () => {
    it('should query transfer verification endpoint by reference', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'Transfer details',
          status: 'success',
          data: {
            status: 'success',
            merchant_reference: 'ref-1791192600',
            chapa_reference: 'TRX-123456',
          },
        }),
      });

      setFetchOverride(mockFetch);

      const result = await verifyTransfer('ref-1791192600');

      expect(result.status).toBe('success');
      expect(result.reference).toBe('ref-1791192600');
      expect(result.gatewayReference).toBe('TRX-123456');

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [calledUrl] = mockFetch.mock.calls[0];
      expect(calledUrl).toContain('/transfers/verify/ref-1791192600');
    });
  });
});
