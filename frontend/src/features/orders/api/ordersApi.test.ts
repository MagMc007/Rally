import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import type { ApiError } from '@/types/api';
import type { Order } from '../types/order.types';
import { getCreateOrderInvalidationTags, ordersApi } from './ordersApi';

const mockOrder: Order = {
  id: 'order-uuid-1',
  userId: 'user-uuid-1',
  ticketTypeId: 'tier-uuid-1',
  quantity: 2,
  totalAmount: '1600.00',
  status: 'PENDING',
  expiresAt: '2026-11-20T14:10:00.000Z',
  remainingHoldSeconds: 590,
  createdAt: '2026-11-20T14:00:00.000Z',
  updatedAt: '2026-11-20T14:00:00.000Z',
  ticketType: {
    id: 'tier-uuid-1',
    name: 'General Admission',
    price: '800.00',
    eventId: 'event-uuid-1',
    event: {
      id: 'event-uuid-1',
      title: 'Weekly  live  Jazz  Session',
      venue: 'Bole Garden Stage',
      city: 'Addis Ababa',
      location: 'Bole Garden Stage, Addis Ababa',
      startAt: '2026-12-21T18:30:00.000Z',
      endAt: '2026-12-21T22:00:00.000Z',
    },
  },
  payment: null,
  tickets: null,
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

describe('ordersApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes order query and mutation endpoints on the api slice', () => {
    expect(ordersApi.endpoints.listOrders).toBeDefined();
    expect(ordersApi.endpoints.createOrder).toBeDefined();
    expect(ordersApi.endpoints.getOrder).toBeDefined();
  });

  it('lists orders with status and pagination filters and unwraps the list envelope', async () => {
    const meta = {
      page: 2,
      limit: 10,
      total: 21,
      totalPages: 3,
      hasNext: true,
      hasPrev: true,
    };
    const captured = stubFetch({ success: true, data: [mockOrder], meta });

    const store = makeStore();
    const result = await store.dispatch(
      ordersApi.endpoints.listOrders.initiate({ status: 'PAID', page: 2, limit: 10 })
    );

    expect(result.data).toEqual({ items: [mockOrder], meta });
    const requestUrl = new URL(captured.url, 'http://localhost');
    expect(requestUrl.pathname).toBe('/api/orders');
    expect(Object.fromEntries(requestUrl.searchParams)).toEqual({
      status: 'PAID',
      page: '2',
      limit: '10',
    });
  });

  it('creates an order and sends only the ticket tier and quantity', async () => {
    const captured = stubFetch({ success: true, data: mockOrder }, 201);

    const store = makeStore();
    const result = await store.dispatch(
      ordersApi.endpoints.createOrder.initiate({
        ticketTypeId: 'tier-uuid-1',
        quantity: 2,
        eventId: 'event-uuid-1',
      })
    );

    expect(result.data).toEqual(mockOrder);
    expect(captured.url).toContain('/api/orders');
    expect(captured.method).toBe('POST');
    expect(JSON.parse(captured.body)).toEqual({
      ticketTypeId: 'tier-uuid-1',
      quantity: 2,
    });
  });

  it('normalizes an inventory conflict into an ApiError', async () => {
    stubFetch(
      {
        success: false,
        error: {
          code: 'INSUFFICIENT_STOCK',
          message: 'Requested quantity exceeds available stock',
        },
      },
      409
    );

    const store = makeStore();
    const result = await store.dispatch(
      ordersApi.endpoints.createOrder.initiate({
        ticketTypeId: 'tier-uuid-1',
        quantity: 5,
      })
    );

    expect(result.error).toBeDefined();
    expect(result.error).toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_STOCK',
      message: 'Requested quantity exceeds available stock',
    });
  });

  it('retrieves order details with the unwrapped payload', async () => {
    const captured = stubFetch({ success: true, data: mockOrder });

    const store = makeStore();
    const result = await store.dispatch(
      ordersApi.endpoints.getOrder.initiate('order-uuid-1')
    );

    expect(result.data).toEqual(mockOrder);
    expect(captured.url).toContain('/api/orders/order-uuid-1');
    expect(captured.method).toBe('GET');
  });
});

describe('getCreateOrderInvalidationTags', () => {
  it('refreshes order lists, tier availability and tickets after a successful hold', () => {
    expect(getCreateOrderInvalidationTags(mockOrder, undefined)).toEqual([
      { type: 'OrderList', id: 'LIST' },
      { type: 'TicketType', id: 'event-uuid-1' },
      { type: 'Ticket', id: 'LIST' },
    ]);
  });

  it('falls back to the caller event identifier when the response has no event', () => {
    const orderWithoutEvent: Order = { ...mockOrder, ticketType: null };

    expect(
      getCreateOrderInvalidationTags(orderWithoutEvent, undefined, 'event-from-caller')
    ).toContainEqual({ type: 'TicketType', id: 'event-from-caller' });
  });

  it('refreshes only the affected tiers after an inventory conflict', () => {
    const error = { code: 'INSUFFICIENT_STOCK' } as ApiError;

    expect(getCreateOrderInvalidationTags(undefined, error, 'event-uuid-1')).toEqual([
      { type: 'TicketType', id: 'event-uuid-1' },
    ]);
  });

  it('returns no tags for unrelated failures', () => {
    const error = { code: 'UNAUTHORIZED' } as ApiError;

    expect(getCreateOrderInvalidationTags(undefined, error, 'event-uuid-1')).toEqual([]);
  });
});
