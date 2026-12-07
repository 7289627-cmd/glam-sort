import { expect, test } from '@playwright/test';

test('boot smoke: renders app root with zero console errors', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await page.goto('/');
  await expect(page.locator('#app')).not.toBeEmpty();
  expect(errs).toEqual([]);
});
