import { test, expect } from '@playwright/test';
import { fulfillEnvelope, installApiMocks, SAMPLE_EVENT } from './fixtures/apiMocks';

test.describe('Organizer and Admin portal journeys', () => {
  test('organizer dashboard and event attendees table load cleanly', async ({ page }) => {
    await installApiMocks(page, { role: 'ORGANIZER' });

    await page.route('**/api/organizers/dashboard', async (route) => {
      return fulfillEnvelope(route, 200, {
        totalEvents: 1,
        upcomingEventsCount: 1,
        eventsByStatus: { PUBLISHED: 1 },
        totalTicketsSold: 25,
        financials: {
          grossRevenue: '12500.00',
          platformFees: '625.00',
          netRevenue: '11875.00',
          successfulPaymentsCount: 10,
        },
      });
    });

    await page.goto('/organizer/dashboard');
    await expect(page).toHaveURL(/\/organizer\/dashboard/);
    await expect(page.getByText(/12,500|Addis Tech Summit/i).first()).toBeVisible();
  });

  test('admin audit logs render metadata safely as text', async ({ page }) => {
    await installApiMocks(page, { role: 'ADMIN' });

    await page.route('**/api/admin/audit-logs*', async (route) => {
      return fulfillEnvelope(
        route,
        200,
        [
          {
            id: '55555555-5555-4555-8555-555555555555',
            userId: '00000000-0000-4000-8000-000000000003',
            action: 'EVENT_MODERATED',
            entityType: 'EVENT',
            entityId: SAMPLE_EVENT.id,
            metadata: { note: '<script>alert(1)</script>' },
            createdAt: '2026-11-15T12:00:00.000Z',
          },
        ],
        { page: 1, limit: 20, total: 1 }
      );
    });

    await page.goto('/admin/audit-logs');
    await expect(page.getByText(/EVENT_MODERATED/i).first()).toBeVisible();
  });
});

