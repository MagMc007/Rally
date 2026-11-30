import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import { organizerApi } from './organizerApi';

describe('organizerApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes getMyApplication and applyOrganizer endpoints on the api slice', () => {
    expect(organizerApi.endpoints.getMyApplication).toBeDefined();
    expect(organizerApi.endpoints.applyOrganizer).toBeDefined();
    expect(typeof organizerApi.endpoints.getMyApplication.initiate).toBe('function');
    expect(typeof organizerApi.endpoints.applyOrganizer.initiate).toBe('function');
  });

  it('transforms a 404 response in getMyApplication into data: null without error', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'No organizer verification application found',
          },
        }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    const store = makeStore();
    const result = await store.dispatch(organizerApi.endpoints.getMyApplication.initiate());

    expect(result.data).toBeNull();
    expect(result.error).toBeUndefined();
    expect(result.isSuccess).toBe(true);
  });

  it('passes non-404 errors through as errors in getMyApplication', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Database query failed',
          },
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    const store = makeStore();
    const result = await store.dispatch(organizerApi.endpoints.getMyApplication.initiate());

    expect(result.error).toBeDefined();
    if (result.error && 'status' in result.error) {
      expect(result.error.status).toBe(500);
    }
  });

  it('returns application data when getMyApplication returns 200', async () => {
    const mockApp = {
      id: 'app-uuid-1',
      userId: 'user-uuid-1',
      applicantEmail: 'selam@example.com',
      businessName: 'Addis Live',
      status: 'PENDING' as const,
      submittedAt: '2026-11-17T12:00:00Z',
      createdAt: '2026-11-17T12:00:00Z',
      updatedAt: '2026-11-17T12:00:00Z',
    };

    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: mockApp,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    const store = makeStore();
    const result = await store.dispatch(organizerApi.endpoints.getMyApplication.initiate());

    expect(result.data).toEqual(mockApp);
    expect(result.isSuccess).toBe(true);
  });

  it('lists applications with a status filter and unwraps pagination', async () => {
    let capturedUrl = '';
    global.fetch = vi.fn().mockImplementation((input) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 'application-uuid-1',
                userId: 'user-uuid-1',
                applicantEmail: 'jane@example.com',
                businessName: 'Jane Events',
                status: 'PENDING',
                submittedAt: '2026-11-01T00:00:00Z',
                createdAt: '2026-11-01T00:00:00Z',
                updatedAt: '2026-11-01T00:00:00Z',
              },
            ],
            meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      organizerApi.endpoints.listApplications.initiate({ status: 'PENDING' })
    );

    expect(capturedUrl).toContain('status=PENDING');
    expect(result.data?.items).toHaveLength(1);
    expect(result.data?.meta.total).toBe(1);
  });

  it('sends the rejection reason to the reject endpoint', async () => {
    let capturedUrl = '';
    let capturedBody = '';
    let capturedMethod = '';
    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      capturedMethod = input instanceof Request ? input.method : init?.method || 'GET';
      capturedBody = input instanceof Request ? await input.text() : String(init?.body || '');
      return Promise.resolve(
        new Response(
          JSON.stringify({ success: true, data: { id: 'application-uuid-1', status: 'REJECTED' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    const store = makeStore();
    await store.dispatch(
      organizerApi.endpoints.rejectApplication.initiate({
        id: 'application-uuid-1',
        rejectionReason: 'Documents could not be verified',
      })
    );

    expect(capturedUrl).toContain('/api/organizers/applications/application-uuid-1/reject');
    expect(capturedMethod).toBe('PATCH');
    expect(JSON.parse(capturedBody)).toEqual({
      rejectionReason: 'Documents could not be verified',
    });
  });
});
