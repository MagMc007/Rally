import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import { usersApi } from './usersApi';

describe('usersApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes getProfile, updateProfile, and getPublicProfile endpoints', () => {
    expect(usersApi.endpoints.getProfile).toBeDefined();
    expect(usersApi.endpoints.updateProfile).toBeDefined();
    expect(usersApi.endpoints.getPublicProfile).toBeDefined();
  });

  it('fetches authenticated user profile via getProfile', async () => {
    const mockProfile = {
      id: 'user-uuid-1',
      email: 'selam@example.com',
      name: 'Selam Tadesse',
      username: 'selam_t',
      role: 'USER',
      createdAt: '2026-11-17T12:00:00Z',
    };

    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: mockProfile,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    const store = makeStore();
    const result = await store.dispatch(usersApi.endpoints.getProfile.initiate());

    expect(result.data).toEqual(mockProfile);
    expect(result.isSuccess).toBe(true);
  });

  it('sends PATCH request to update user profile via updateProfile', async () => {
    const updatedProfile = {
      id: 'user-uuid-1',
      email: 'selam@example.com',
      name: 'Selam Updated',
      username: 'selam_new',
      role: 'USER',
      createdAt: '2026-11-17T12:00:00Z',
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
          data: updatedProfile,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      usersApi.endpoints.updateProfile.initiate({
        name: 'Selam Updated',
        username: 'selam_new',
      })
    );

    expect(capturedUrl).toContain('/api/users/me');
    expect(capturedMethod).toBe('PATCH');
    expect(JSON.parse(capturedBody)).toEqual({
      name: 'Selam Updated',
      username: 'selam_new',
    });
    expect(result.data).toEqual(updatedProfile);
  });

  it('returns normalized 409 error on duplicate username conflict', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'CONFLICT',
            message: 'Username is already taken',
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
      usersApi.endpoints.updateProfile.initiate({
        name: 'Selam Tadesse',
        username: 'already_taken',
      })
    );

    expect(result.error).toBeDefined();
    if (result.error && 'status' in result.error) {
      expect(result.error.status).toBe(409);
      expect(result.error.code).toBe('CONFLICT');
      expect(result.error.message).toBe('Username is already taken');
    }
  });

  it('fetches public profile by id via getPublicProfile', async () => {
    const mockPublicProfile = {
      id: 'organizer-uuid-99',
      name: 'Habesha Concerts',
      username: 'habeshaconcerts',
      role: 'ORGANIZER',
      createdAt: '2026-11-01T00:00:00Z',
    };

    let capturedUrl = '';

    global.fetch = vi.fn().mockImplementation((input) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: mockPublicProfile,
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      usersApi.endpoints.getPublicProfile.initiate('organizer-uuid-99')
    );

    expect(capturedUrl).toContain('/api/users/organizer-uuid-99');
    expect(result.data).toEqual(mockPublicProfile);
  });

  it('lists users with filters and unwraps the pagination envelope', async () => {
    let capturedUrl = '';
    global.fetch = vi.fn().mockImplementation((input) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 'user-uuid-2',
                name: 'Jane Doe',
                username: 'jane',
                role: 'ORGANIZER',
                createdAt: '2026-11-01T00:00:00Z',
              },
            ],
            meta: { page: 2, limit: 10, total: 1, totalPages: 1, hasNext: false, hasPrev: true },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      usersApi.endpoints.adminListUsers.initiate({
        role: 'ORGANIZER',
        search: 'jane',
        page: 2,
        limit: 10,
      })
    );

    expect(capturedUrl).toContain('role=ORGANIZER');
    expect(capturedUrl).toContain('search=jane');
    expect(result.data?.items).toHaveLength(1);
    expect(result.data?.meta.total).toBe(1);
  });

  it('sends a role change payload and reports last-admin conflicts', async () => {
    let capturedMethod = '';
    let capturedBody = '';
    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      capturedMethod = input instanceof Request ? input.method : init?.method || 'GET';
      capturedBody = input instanceof Request ? await input.text() : String(init?.body || '');
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'CONFLICT', message: 'Cannot demote the last remaining administrator' },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    const store = makeStore();
    const result = await store.dispatch(
      usersApi.endpoints.changeUserRole.initiate({ id: 'user-uuid-2', role: 'USER' })
    );

    expect(capturedMethod).toBe('PATCH');
    expect(JSON.parse(capturedBody)).toEqual({ role: 'USER' });
    expect(result.error).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'Cannot demote the last remaining administrator',
    });
  });
});
