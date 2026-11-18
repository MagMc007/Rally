import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import { ticketsApi } from './ticketsApi';

describe('ticketsApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes ticket types query and mutation endpoints on the api slice', () => {
    expect(ticketsApi.endpoints.listTicketTypes).toBeDefined();
    expect(ticketsApi.endpoints.createTicketType).toBeDefined();
    expect(ticketsApi.endpoints.updateTicketType).toBeDefined();
    expect(ticketsApi.endpoints.deleteTicketType).toBeDefined();
  });

  it('queries listTicketTypes and returns array of tiers', async () => {
    const mockTiers = [
      {
        id: 'tier-uuid-1',
        eventId: 'event-uuid-1',
        name: 'Early Bird',
        description: 'Discounted entry',
        price: '300.00',
        quantity: 100,
        soldQuantity: 15,
        available: 85,
        purchaseLimit: 4,
        createdAt: '2026-11-18T10:00:00.000Z',
        updatedAt: '2026-11-18T10:00:00.000Z',
      },
    ];

    let capturedUrl = '';
    let capturedMethod = '';

    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      if (input instanceof Request) {
        capturedUrl = input.url;
        capturedMethod = input.method;
      } else {
        capturedUrl = String(input);
        capturedMethod = init?.method || 'GET';
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: mockTiers,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.listTicketTypes.initiate('event-uuid-1')
    );

    expect(result.data).toEqual(mockTiers);
    expect(capturedUrl).toContain('/api/events/event-uuid-1/ticket-types');
    expect(capturedMethod).toBe('GET');
  });

  it('dispatches createTicketType mutation and returns created tier', async () => {
    const mockCreatedTier = {
      id: 'tier-uuid-2',
      eventId: 'event-uuid-1',
      name: 'VIP Front Lounge',
      description: 'Lounge access with complimentary drinks',
      price: '1500.00',
      quantity: 50,
      soldQuantity: 0,
      available: 50,
      purchaseLimit: 2,
      createdAt: '2026-11-18T11:00:00.000Z',
      updatedAt: '2026-11-18T11:00:00.000Z',
    };

    let capturedUrl = '';
    let capturedMethod = '';
    let capturedBody = '';

    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      if (input instanceof Request) {
        capturedUrl = input.url;
        capturedMethod = input.method;
        capturedBody = await input.text();
      } else {
        capturedUrl = String(input);
        capturedMethod = init?.method || 'GET';
        capturedBody = String(init?.body || '');
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: mockCreatedTier,
        }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.createTicketType.initiate({
        eventId: 'event-uuid-1',
        data: {
          name: 'VIP Front Lounge',
          price: '1500.00',
          quantity: 50,
          purchaseLimit: 2,
        },
      })
    );

    expect(result.data).toEqual(mockCreatedTier);
    expect(capturedUrl).toContain('/api/events/event-uuid-1/ticket-types');
    expect(capturedMethod).toBe('POST');
    expect(JSON.parse(capturedBody)).toMatchObject({
      name: 'VIP Front Lounge',
      price: '1500.00',
      quantity: 50,
    });
  });

  it('dispatches updateTicketType mutation and returns updated tier', async () => {
    const mockUpdatedTier = {
      id: 'tier-uuid-1',
      eventId: 'event-uuid-1',
      name: 'Early Bird Revised',
      price: '350.00',
      quantity: 120,
    };

    let capturedUrl = '';
    let capturedMethod = '';

    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      if (input instanceof Request) {
        capturedUrl = input.url;
        capturedMethod = input.method;
      } else {
        capturedUrl = String(input);
        capturedMethod = init?.method || 'GET';
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: mockUpdatedTier,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.updateTicketType.initiate({
        id: 'tier-uuid-1',
        eventId: 'event-uuid-1',
        data: {
          name: 'Early Bird Revised',
          price: '350.00',
          quantity: 120,
        },
      })
    );

    expect(result.data).toEqual(mockUpdatedTier);
    expect(capturedUrl).toContain('/api/ticket-types/tier-uuid-1');
    expect(capturedMethod).toBe('PATCH');
  });

  it('dispatches deleteTicketType mutation and returns confirmation', async () => {
    let capturedUrl = '';
    let capturedMethod = '';

    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      if (input instanceof Request) {
        capturedUrl = input.url;
        capturedMethod = input.method;
      } else {
        capturedUrl = String(input);
        capturedMethod = init?.method || 'GET';
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: { message: 'Ticket type deleted successfully' },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.deleteTicketType.initiate({
        id: 'tier-uuid-1',
        eventId: 'event-uuid-1',
      })
    );

    expect(result.data).toEqual({ message: 'Ticket type deleted successfully' });
    expect(capturedUrl).toContain('/api/ticket-types/tier-uuid-1');
    expect(capturedMethod).toBe('DELETE');
  });

  it('handles 409 conflict when deleting a tier with sold tickets', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'CONFLICT',
            message: 'Cannot delete a ticket type that has existing sales or holds',
          },
        }),
        {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.deleteTicketType.initiate({
        id: 'tier-with-sales',
        eventId: 'event-uuid-1',
      })
    );

    expect(result.error).toBeDefined();
    if (result.error && 'status' in result.error) {
      expect(result.error.status).toBe(409);
    }
  });
});
