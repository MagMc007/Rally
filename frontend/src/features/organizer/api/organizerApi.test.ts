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
});
