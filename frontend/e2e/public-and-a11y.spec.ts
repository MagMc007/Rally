import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { installApiMocks } from './fixtures/apiMocks';

test.describe('Public surfaces, SEO, security headers, and accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await installApiMocks(page, { role: null });
  });

  test('renders landing page without horizontal overflow and passes axe scan', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    // Security headers configured in next.config.ts
    const headers = response?.headers() ?? {};
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['permissions-policy']).toContain('camera=(self)');

    // Responsive check: no horizontal scrollbar overflow
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test('discovery filters persist in URL across reload and pass axe scan', async ({ page }) => {
    await page.goto('/events?search=Tech&category=TECH');
    await expect(page).toHaveURL(/search=Tech/);
    await page.reload();
    await expect(page).toHaveURL(/search=Tech/);
    await expect(page).toHaveURL(/category=TECH/);

    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test('robots.txt disallows private surfaces and sitemap.xml is served', async ({ request }) => {
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('Disallow: /admin');
    expect(robotsText).toContain('Disallow: /organizer');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('<urlset');
  });
});

