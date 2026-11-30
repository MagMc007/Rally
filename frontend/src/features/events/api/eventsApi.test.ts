import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import { eventsApi } from './eventsApi';

describe('eventsApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes event query and mutation endpoints on the api slice', () => {
    expect(eventsApi.endpoints.listEvents).toBeDefined();
    expect(eventsApi.endpoints.getEvent).toBeDefined();
    expect(eventsApi.endpoints.createEvent).toBeDefined();
    expect(eventsApi.endpoints.updateEvent).toBeDefined();
    expect(eventsApi.endpoints.deleteEvent).toBeDefined();
    expect(eventsApi.endpoints.publishEvent).toBeDefined();
  });

  it('dispatches createEvent mutation and returns newly created event', async () => {
    const mockCreatedEvent = {
      id: 'event-uuid-1',
      organizerId: 'org-uuid-1',
      title: 'Ethio Tech Summit 2026',
      description: 'Annual gathering of tech innovators.',
      bannerUrl: 'https://example.com/banner.jpg',
      category: 'TECHNOLOGY',
      venue: 'Millennium Hall',
      city: 'Addis Ababa',
      location: 'Millennium Hall, Addis Ababa',
      latitude: '9.01',
      longitude: '38.75',
      startAt: '2026-11-20T09:00:00.000Z',
      endAt: '2026-11-20T17:00:00.000Z',
      status: 'DRAFT',
      moderationStatus: 'APPROVED',
      createdAt: '2026-11-18T10:00:00.000Z',
      ticketTypesSummary: [],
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
          data: mockCreatedEvent,
        }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      eventsApi.endpoints.createEvent.initiate({
        title: 'Ethio Tech Summit 2026',
        category: 'TECHNOLOGY',
        venue: 'Millennium Hall',
        city: 'Addis Ababa',
        startAt: '2026-11-20T09:00:00.000Z',
        endAt: '2026-11-20T17:00:00.000Z',
      })
    );

    expect(result.data).toEqual(mockCreatedEvent);
    expect(capturedUrl).toContain('/api/events');
    expect(capturedMethod).toBe('POST');
    expect(JSON.parse(capturedBody)).toMatchObject({
      title: 'Ethio Tech Summit 2026',
      category: 'TECHNOLOGY',
    });
  });

  it('dispatches updateEvent mutation and returns updated event details', async () => {
    const mockUpdatedEvent = {
      id: 'event-uuid-1',
      title: 'Updated Tech Summit 2026',
      venue: 'Skylight Hotel',
      city: 'Addis Ababa',
      status: 'DRAFT',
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
          data: mockUpdatedEvent,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      eventsApi.endpoints.updateEvent.initiate({
        id: 'event-uuid-1',
        data: {
          title: 'Updated Tech Summit 2026',
          venue: 'Skylight Hotel',
        },
      })
    );

    expect(result.data).toEqual(mockUpdatedEvent);
    expect(capturedUrl).toContain('/api/events/event-uuid-1');
    expect(capturedMethod).toBe('PATCH');
  });

  it('dispatches deleteEvent mutation and returns confirmation', async () => {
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
          data: { id: 'event-uuid-1', deleted: true },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      eventsApi.endpoints.deleteEvent.initiate('event-uuid-1')
    );

    expect(result.data).toEqual({ id: 'event-uuid-1', deleted: true });
    expect(capturedUrl).toContain('/api/events/event-uuid-1');
    expect(capturedMethod).toBe('DELETE');
  });

  it('handles 409 conflict when deleteEvent fails on non-draft event', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'CONFLICT',
            message: 'Only draft events can be deleted. Published or active events must be cancelled.',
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
      eventsApi.endpoints.deleteEvent.initiate('event-published-1')
    );

    expect(result.error).toBeDefined();
    if (result.error && 'status' in result.error) {
      expect(result.error.status).toBe(409);
    }
  });

  it('dispatches publishEvent mutation and returns published event', async () => {
    const mockPublishedEvent = {
      id: 'event-uuid-1',
      title: 'Published Event',
      status: 'PUBLISHED',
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
          data: mockPublishedEvent,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      eventsApi.endpoints.publishEvent.initiate('event-uuid-1')
    );

    expect(result.data).toEqual(mockPublishedEvent);
    expect(capturedUrl).toContain('/api/events/event-uuid-1/publish');
    expect(capturedMethod).toBe('POST');
  });

  it('lists moderation events with a status filter and unwraps pagination', async () => {
    let capturedUrl = '';
    global.fetch = vi.fn().mockImplementation((input) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: [{ id: 'event-uuid-1', title: 'Community Meetup', moderationStatus: 'APPROVED' }],
            meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      eventsApi.endpoints.listModerationEvents.initiate({ status: 'APPROVED' })
    );

    expect(capturedUrl).toContain('/api/events/moderation');
    expect(capturedUrl).toContain('status=APPROVED');
    expect(result.data?.items).toHaveLength(1);
    expect(result.data?.meta.total).toBe(1);
  });

  it('posts a moderation action with its reason', async () => {
    let capturedUrl = '';
    let capturedBody = '';
    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      capturedBody = input instanceof Request ? await input.text() : String(init?.body || '');
      return Promise.resolve(
        new Response(
          JSON.stringify({ success: true, data: { id: 'event-uuid-1', moderationStatus: 'REMOVED' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    const store = makeStore();
    await store.dispatch(
      eventsApi.endpoints.moderateEvent.initiate({
        id: 'event-uuid-1',
        data: { action: 'REMOVE', reason: 'Misleading listing content' },
      })
    );

    expect(capturedUrl).toContain('/api/events/event-uuid-1/moderate');
    expect(JSON.parse(capturedBody)).toEqual({
      action: 'REMOVE',
      reason: 'Misleading listing content',
    });
  });
});
