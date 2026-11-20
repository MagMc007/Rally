import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import type { PaymentDetails } from '../types/payment.types';
import {
  getInitiatePaymentInvalidationTags,
  paymentsApi,
} from './paymentsApi';

const mockPayment: PaymentDetails = {
  id: 'payment-uuid-1',
  orderId: 'order-uuid-1',
  transactionId: 'rly_orduuid_abc12345',
  amount: '1600.00',
  currency: 'ETB',
  status: 'SUCCESS',
  paymentMethod: 'telebirr',
  platformFee: '80.00',
  organizerAmount: '1520.00',
  paidAt: '2026-11-20T14:05:00.000Z',
  createdAt: '2026-11-20T14:01:00.000Z',
  updatedAt: '2026-11-20T14:05:00.000Z',
};

const mockCheckoutSession = {
  paymentId: 'payment-uuid-1',
  orderId: 'order-uuid-1',
  transactionId: 'rly_orduuid_abc12345',
  checkoutUrl: 'https://checkout.chapa.co/checkout/payment/mock-hash',
  amount: '1600.00',
  currency: 'ETB',
  status: 'PENDING',
};

/**
 * Replaces global.fetch with a stub that records the outgoing request and returns a fixed payload.
 */
function stubFetch(payload: unknown, status = 200) {
  const captured = { url: '', method: '', body: '' };

  global.fetch = vi.fn().mockImplementation(async (input, init) => {
    if (input instanceof Request) {
      captured.url = input.url;
      captured.method = input.method;
      captured.body = await input.text();
    } else {
      captured.url = String(input);
      captured.method = init?.method || 'GET';
      captured.body = String(init?.body || '');
    }

    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  return captured;
}

describe('paymentsApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes payment query and mutation endpoints on the api slice', () => {
    expect(paymentsApi.endpoints.initiatePayment).toBeDefined();
    expect(paymentsApi.endpoints.getPayment).toBeDefined();
  });

  it('initiates checkout and returns the unwrapped session details', async () => {
    const captured = stubFetch({ success: true, data: mockCheckoutSession }, 201);

    const store = makeStore();
    const result = await store.dispatch(
      paymentsApi.endpoints.initiatePayment.initiate({ orderId: 'order-uuid-1' })
    );

    expect(result.data).toEqual(mockCheckoutSession);
    expect(captured.url).toContain('/api/payments');
    expect(captured.method).toBe('POST');
    expect(JSON.parse(captured.body)).toEqual({ orderId: 'order-uuid-1' });
  });

  it('normalizes an expired hold rejection into an ApiError', async () => {
    stubFetch(
      {
        success: false,
        error: {
          code: 'ORDER_EXPIRED',
          message: 'Order checkout hold has expired',
        },
      },
      409
    );

    const store = makeStore();
    const result = await store.dispatch(
      paymentsApi.endpoints.initiatePayment.initiate({ orderId: 'order-uuid-1' })
    );

    expect(result.error).toMatchObject({
      status: 409,
      code: 'ORDER_EXPIRED',
    });
  });

  it('retrieves payment details with the unwrapped payload', async () => {
    const captured = stubFetch({ success: true, data: mockPayment });

    const store = makeStore();
    const result = await store.dispatch(
      paymentsApi.endpoints.getPayment.initiate('payment-uuid-1')
    );

    expect(result.data).toEqual(mockPayment);
    expect(captured.url).toContain('/api/payments/payment-uuid-1');
    expect(captured.method).toBe('GET');
  });
});

describe('getInitiatePaymentInvalidationTags', () => {
  it('refreshes the order detail and order list after checkout begins', () => {
    expect(getInitiatePaymentInvalidationTags('order-uuid-1')).toEqual([
      { type: 'Order', id: 'order-uuid-1' },
      { type: 'OrderList', id: 'LIST' },
    ]);
  });
});
