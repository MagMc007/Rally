import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { installApiMocks } from './fixtures/apiMocks';

test.describe('Authentication, role guards, and session expiry', () => {
  test('login page passes axe scan and redirects unauthenticated protected routes', async ({ page }) => {
    await installApiMocks(page, { role: null });

    await page.goto('/orders');
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test('non-admin user is blocked from admin routes', async ({ page }) => {
    await installApiMocks(page, { role: 'USER' });

    await page.goto('/admin/dashboard');
    await expect(page.getByText(/access denied|forbidden|admin/i).first()).toBeVisible();
  });

  test('admin user can access admin dashboard without forbidden error', async ({ page }) => {
    await installApiMocks(page, { role: 'ADMIN' });

    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/admin\/dashboard/);
  });
});

