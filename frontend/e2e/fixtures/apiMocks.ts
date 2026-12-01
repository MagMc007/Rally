import type { Page, Route } from '@playwright/test';

export type MockRole = 'USER' | 'ORGANIZER' | 'ADMIN' | null;

export interface MockUser {
  id: string;
  email: string;
  name: string;
  username: string;
  role: Exclude<MockRole, null>;
}

const USERS_BY_ROLE: Record<Exclude<MockRole, null>, MockUser> = {
  USER: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'attendee@rally.test',
    name: 'Abebe Bikila',
    username: 'abebe',
    role: 'USER',
  },
  ORGANIZER: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'organizer@rally.test',
    name: 'Selam Events',
    username: 'selam_events',
    role: 'ORGANIZER',
  },
  ADMIN: {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'admin@rally.test',
    name: 'Rally Admin',
    username: 'rally_admin',
    role: 'ADMIN',
  },
};

export const SAMPLE_EVENT = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Addis Tech Summit 2026',
  description: 'Annual builder conference in Addis Ababa.',
  category: 'TECH',
  city: 'Addis Ababa',
  location: 'Millennium Hall',
  startAt: '2026-12-20T09:00:00.000Z',
  endAt: '2026-12-20T18:00:00.000Z',
  status: 'PUBLISHED',
  moderationStatus: 'APPROVED',
  bannerUrl: null,
  organizer: { id: USERS_BY_ROLE.ORGANIZER.id, name: USERS_BY_ROLE.ORGANIZER.name },
  ticketTypesSummary: [
    { id: '22222222-2222-4222-8222-222222222222', name: 'General', price: '500.00', available: 25 },
  ],
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
};

/**
 * Fulfils a Playwright route with the standard Rally JSON envelope.
 *
 * @param {Route} route Playwright intercepted route
 * @param {number} status HTTP status code
 * @param {unknown} data Response data payload
 * @param {Record<string, unknown>} [meta] Optional pagination metadata
 */
export async function fulfillEnvelope(
  route: Route,
  status: number,
  data: unknown,
  meta?: Record<string, unknown>
): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify({
      success: status >= 200 && status < 300,
      ...(status >= 200 && status < 300 ? { data, ...(meta ? { meta } : {}) } : { error: data }),
    }),
  });
}

/**
 * Installs deterministic API route stubs on a Playwright page for fast E2E runs.
 *
 * @param {Page} page Playwright page instance
 * @param {{ role?: MockRole }} [options] Initial auth role configuration
 */
export async function installApiMocks(
  page: Page,
  options: { role?: MockRole } = {}
): Promise<void> {
  let activeRole: MockRole = options.role ?? null;

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();

    if (path === '/api/auth/me') {
      if (!activeRole) {
        return fulfillEnvelope(route, 401, { code: 'UNAUTHORIZED', message: 'Not authenticated' });
      }
      return fulfillEnvelope(route, 200, USERS_BY_ROLE[activeRole]);
    }

    if (path === '/api/auth/login' && method === 'POST') {
      activeRole = options.role ?? 'USER';
      return fulfillEnvelope(route, 200, { user: USERS_BY_ROLE[activeRole] });
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      activeRole = null;
      return fulfillEnvelope(route, 200, { message: 'Logged out' });
    }

    if (path === '/api/auth/refresh' && method === 'POST') {
      return fulfillEnvelope(route, 401, { code: 'UNAUTHORIZED', message: 'Session expired' });
    }

    if (path === '/api/events' && method === 'GET') {
      return fulfillEnvelope(route, 200, [SAMPLE_EVENT], { page: 1, limit: 20, total: 1 });
    }

    if (path === `/api/events/${SAMPLE_EVENT.id}` && method === 'GET') {
      return fulfillEnvelope(route, 200, SAMPLE_EVENT);
    }

    if (path === `/api/events/${SAMPLE_EVENT.id}/ticket-types` && method === 'GET') {
      return fulfillEnvelope(route, 200, [
        {
          id: '22222222-2222-4222-8222-222222222222',
          eventId: SAMPLE_EVENT.id,
          name: 'General',
          description: 'Standard entry',
          price: '500.00',
          quantity: 100,
          soldQuantity: 75,
          available: 25,
          maxPurchasable: 10,
          purchaseLimit: 10,
        },
      ]);
    }

    if (path === '/api/orders' && method === 'GET') {
      return fulfillEnvelope(route, 200, [], { page: 1, limit: 20, total: 0 });
    }

    if (path === '/api/tickets' && method === 'GET') {
      return fulfillEnvelope(route, 200, [], { page: 1, limit: 20, total: 0 });
    }

    return fulfillEnvelope(route, 200, {});
  });
}

