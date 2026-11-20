import { describe, it, expect } from 'vitest';
import type { Order } from '../types/order.types';
import { resolveOrderViewState } from './orderState';

const NOW = Date.parse('2026-11-20T14:05:00.000Z');

function buildOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-uuid-1',
    userId: 'user-uuid-1',
    ticketTypeId: 'tier-uuid-1',
    quantity: 2,
    totalAmount: '1600.00',
    status: 'PENDING',
    expiresAt: '2026-11-20T14:15:00.000Z',
    remainingHoldSeconds: 600,
    createdAt: '2026-11-20T14:00:00.000Z',
    updatedAt: '2026-11-20T14:00:00.000Z',
    ticketType: {
      id: 'tier-uuid-1',
      name: 'General Admission',
      price: '800.00',
      eventId: 'event-uuid-1',
    },
    payment: null,
    tickets: null,
    ...overrides,
  };
}

describe('resolveOrderViewState', () => {
  it('returns paid only when the backend reports a paid order', () => {
    expect(
      resolveOrderViewState({ order: buildOrder({ status: 'PAID' }), now: NOW })
    ).toBe('paid');
  });

  it('maps refunded orders to the neutral unconfirmed state', () => {
    expect(
      resolveOrderViewState({ order: buildOrder({ status: 'REFUNDED' }), now: NOW })
    ).toBe('unconfirmed');
  });

  it('maps cancelled holds to the expired state', () => {
    expect(
      resolveOrderViewState({ order: buildOrder({ status: 'CANCELLED' }), now: NOW })
    ).toBe('expired');
  });

  it('returns awaiting_payment for an active hold without a payment', () => {
    expect(resolveOrderViewState({ order: buildOrder(), now: NOW })).toBe(
      'awaiting_payment'
    );
  });

  it('returns confirming after a checkout return while payment is pending', () => {
    const order = buildOrder({
      payment: {
        id: 'payment-uuid-1',
        transactionId: 'rly_orduuid_abcd1234',
        amount: '1600.00',
        status: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        createdAt: '2026-11-20T14:02:00.000Z',
        updatedAt: '2026-11-20T14:02:00.000Z',
      },
    });

    expect(
      resolveOrderViewState({ order, now: NOW, justReturned: true })
    ).toBe('confirming');
    expect(resolveOrderViewState({ order, now: NOW })).toBe('awaiting_payment');
  });

  it('does not promote a successful payment to paid while the order is still pending', () => {
    const order = buildOrder({
      payment: {
        id: 'payment-uuid-1',
        transactionId: 'rly_orduuid_abcd1234',
        amount: '1600.00',
        status: 'SUCCESS',
        paymentMethod: 'telebirr',
        paidAt: '2026-11-20T14:04:00.000Z',
        createdAt: '2026-11-20T14:02:00.000Z',
        updatedAt: '2026-11-20T14:04:00.000Z',
      },
    });

    expect(resolveOrderViewState({ order, now: NOW })).toBe('confirming');
  });

  it('returns payment_failed for a failed payment while the hold is valid', () => {
    const order = buildOrder({
      payment: {
        id: 'payment-uuid-1',
        transactionId: 'rly_orduuid_abcd1234',
        amount: '1600.00',
        status: 'FAILED',
        paymentMethod: null,
        paidAt: null,
        createdAt: '2026-11-20T14:02:00.000Z',
        updatedAt: '2026-11-20T14:04:00.000Z',
      },
    });

    expect(resolveOrderViewState({ order, now: NOW, justReturned: true })).toBe(
      'payment_failed'
    );
  });

  it('prioritizes an expired hold over payment states', () => {
    const expiredByTime = buildOrder({ expiresAt: '2026-11-20T14:00:00.000Z' });
    const expiredByCounter = buildOrder({ remainingHoldSeconds: 0 });

    expect(resolveOrderViewState({ order: expiredByTime, now: NOW })).toBe('expired');
    expect(resolveOrderViewState({ order: expiredByCounter, now: NOW })).toBe('expired');
  });

  it('detects expiry from the backend hold counter without a client clock', () => {
    expect(
      resolveOrderViewState({
        order: buildOrder({ remainingHoldSeconds: 0 }),
      })
    ).toBe('expired');
  });

  it('degrades unknown statuses to the neutral state', () => {
    const order = buildOrder({ status: 'UNKNOWN' as Order['status'] });

    expect(resolveOrderViewState({ order, now: NOW })).toBe('unconfirmed');
  });
});
