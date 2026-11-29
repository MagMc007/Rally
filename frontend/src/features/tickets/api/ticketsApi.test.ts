import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import type { Ticket, TicketQrResponse } from '../types/ticket.types';
import { ticketsApi } from './ticketsApi';

const mockTicket: Ticket = {
  id: 'ticket-uuid-1',
  orderId: 'order-uuid-1',
  eventId: 'event-uuid-1',
  ticketCode: 'RLY-A3X9K7M2',
  status: 'VALID',
  checkedInAt: null,
  createdAt: '2026-11-02T10:00:00.000Z',
  event: {
    id: 'event-uuid-1',
    title: 'Weekly  live  Jazz  Session',
    venue: 'Bole Garden Stage',
    city: 'Addis Ababa',
    location: 'Bole Garden Stage, Addis Ababa',
    policies: null,
    startAt: '2026-12-21T18:30:00.000Z',
    endAt: '2026-12-21T22:00:00.000Z',
    bannerUrl: null,
    status: 'PUBLISHED',
  },
  ticketType: { id: 'tier-uuid-1', name: 'General Admission', price: '800.00' },
  attendee: { id: 'user-uuid-1', name: 'Abebe Bikila', username: null },
};

const mockQr: TicketQrResponse = {
  format: 'json',
  qrDataUrl: 'data:image/png;base64,iVBORw0KGgo',
  qrToken: 'v1.signed-token',
  ticketCode: mockTicket.ticketCode,
  status: 'VALID',
  checkedInAt: null,
  ticket: mockTicket,
};

/**
 * Replaces global.fetch with a stub that records the request URL and returns a fixed payload.
 */
function stubFetch(payload: unknown, status = 200) {
  const captured = { url: '' };

  global.fetch = vi.fn().mockImplementation(async (input) => {
    captured.url = input instanceof Request ? input.url : String(input);
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  return captured;
}

describe('ticketsApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes ticket pass query and ticket type endpoints on the api slice', () => {
    expect(ticketsApi.endpoints.listTickets).toBeDefined();
    expect(ticketsApi.endpoints.getTicket).toBeDefined();
    expect(ticketsApi.endpoints.getTicketQr).toBeDefined();
    expect(ticketsApi.endpoints.listTicketTypes).toBeDefined();
    expect(ticketsApi.endpoints.createTicketType).toBeDefined();
    expect(ticketsApi.endpoints.updateTicketType).toBeDefined();
    expect(ticketsApi.endpoints.deleteTicketType).toBeDefined();
  });

  it('lists user tickets with status, event and pagination filters and unwraps the list envelope', async () => {
    const meta = {
      page: 1,
      limit: 20,
      total: 4,
      totalPages: 1,
      hasNext: false,
      hasPrev: false,
    };
    const captured = stubFetch({ success: true, data: [mockTicket], meta });

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.listTickets.initiate({
        status: 'VALID',
        eventId: 'event-uuid-1',
        page: 1,
        limit: 20,
      })
    );

    expect(result.data).toEqual({ items: [mockTicket], meta });
    const requestUrl = new URL(captured.url, 'http://localhost');
    expect(requestUrl.pathname).toBe('/api/tickets');
    expect(Object.fromEntries(requestUrl.searchParams)).toEqual({
      status: 'VALID',
      eventId: 'event-uuid-1',
      page: '1',
      limit: '20',
    });
  });

  it('retrieves a single ticket with the unwrapped payload', async () => {
    const captured = stubFetch({ success: true, data: mockTicket });

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.getTicket.initiate('ticket-uuid-1')
    );

    expect(result.data).toEqual(mockTicket);
    const requestUrl = new URL(captured.url, 'http://localhost');
    expect(requestUrl.pathname).toBe('/api/tickets/ticket-uuid-1');
  });

  it('requests the backend QR data URL with the JSON format and used-pass permission', async () => {
    const captured = stubFetch({ success: true, data: mockQr });

    const store = makeStore();
    const result = await store.dispatch(
      ticketsApi.endpoints.getTicketQr.initiate({ ticketId: 'ticket-uuid-1', allowUsed: true })
    );

    expect(result.data).toEqual(mockQr);
    expect(result.data?.qrDataUrl).toBe('data:image/png;base64,iVBORw0KGgo');
    const requestUrl = new URL(captured.url, 'http://localhost');
    expect(requestUrl.pathname).toBe('/api/tickets/ticket-uuid-1/qr');
    expect(Object.fromEntries(requestUrl.searchParams)).toEqual({
      format: 'json',
      allowUsed: 'true',
    });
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
