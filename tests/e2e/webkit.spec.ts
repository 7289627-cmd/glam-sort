import { test, expect } from '@playwright/test';

test('WebKit (Safari) smoke test boots cleanly without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?qa=1&freeze=1&case=c01&mode=rookie');
  await page.waitForFunction(() => Boolean((window as any).__QA__?.ready?.()));
  expect(errors).toEqual([]);
});
