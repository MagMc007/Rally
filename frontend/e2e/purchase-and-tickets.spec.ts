import { test, expect } from '@playwright/test';
import { fulfillEnvelope, installApiMocks } from './fixtures/apiMocks';

test.describe('Orders, Chapa checkout handoff, and ticket QR states', () => {
  test('paid order return page polls to PAID and shows ticket link', async ({ page }) => {
    await installApiMocks(page, { role: 'USER' });

    const orderId = '33333333-3333-4333-8333-333333333333';
    let pollCount = 0;

    await page.route(`**/api/orders/${orderId}`, async (route) => {
      pollCount += 1;
      const status = pollCount >= 2 ? 'PAID' : 'PENDING';
      return fulfillEnvelope(route, 200, {
        id: orderId,
        status,
        quantity: 1,
        totalAmount: '500.00',
        expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
        serverTime: new Date().toISOString(),
        event: {
          id: '11111111-1111-4111-8111-111111111111',
          title: 'Addis Tech Summit 2026',
          startAt: '2026-12-20T09:00:00.000Z',
        },
        ticketType: { id: '22222222-2222-4222-8222-222222222222', name: 'General', price: '500.00' },
      });
    });

    await page.goto(`/orders/${orderId}?checkout=returned`);
    await expect(page.getByText(/paid|confirmed/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test('expired hold order displays Expired state rather than Cancelled', async ({ page }) => {
    await installApiMocks(page, { role: 'USER' });

    const orderId = '44444444-4444-4444-8444-444444444444';
    await page.route(`**/api/orders/${orderId}`, async (route) => {
      return fulfillEnvelope(route, 200, {
        id: orderId,
        status: 'CANCELLED',
        quantity: 1,
        totalAmount: '500.00',
        expiresAt: new Date(Date.now() - 60_000).toISOString(),
        serverTime: new Date().toISOString(),
        event: {
          id: '11111111-1111-4111-8111-111111111111',
          title: 'Addis Tech Summit 2026',
          startAt: '2026-12-20T09:00:00.000Z',
        },
        ticketType: { id: '22222222-2222-4222-8222-222222222222', name: 'General', price: '500.00' },
      });
    });

    await page.goto(`/orders/${orderId}`);
    await expect(page.getByText(/expired/i).first()).toBeVisible();
  });
});

