import { expect, test } from '@playwright/test';

test('webkit smoke: boots title, cold open, and manor hunt cleanly', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('/?qa=1&freeze=1');
  await expect(page.locator('.title-head h1')).toHaveText('BUSTED!');
  await page.locator('[data-act="startCase"][data-arg="manor"]').first().click();
  await page.locator('[data-act="coldSkip"]').click();
  await expect(page.locator('.clue-pill')).toHaveCount(8);
  expect(errs).toEqual([]);
});
