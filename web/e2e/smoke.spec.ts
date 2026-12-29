import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PUBLIC_ROUTES = ['/', '/welcome', '/login', '/bookings', '/coupons', '/support', '/profile', '/privacy', '/admin/login'];

test.describe('PINGME Responsive & Accessibility Smoke @smoke', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`renders ${route} without console errors or horizontal overflow`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(overflow).toBe(false);
      expect(errors).toEqual([]);
    });
  }

  test('passes axe checks on home page (no serious/critical violations)', async ({ page }) => {
    await page.goto('/');
    const results = await new AxeBuilder({ page }).analyze();
    const severe = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe).toEqual([]);
  });

  test('foldable narrow width 280px has no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 280, height: 653 });
    await page.goto('/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    );
    expect(overflow).toBe(false);
  });
});
