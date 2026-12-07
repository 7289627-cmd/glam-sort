import { expect, test } from '@playwright/test';

test('boot smoke: title renders all 4 cases with zero errors and no forbidden buttons', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await page.goto('/?qa=1&freeze=1');
  await expect(page.locator('.title-head h1')).toHaveText('BUSTED!');
  await expect(page.locator('.case-card')).toHaveCount(4);
  await expect(page.locator('.case-card:not(.locked)')).toHaveCount(1);
  await expect(page.locator('.case-card.locked')).toHaveCount(3);
  await expect(page.locator('[data-act="reward"]')).toHaveCount(0);
  await expect(page.locator('button:has-text("Fullscreen")')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('canvas 2d fallback (?gl=0) boots and renders manor hunt cleanly', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('/?qa=1&gl=0&freeze=1');
  const kind = await page.evaluate(() => window.__QA__?.renderer());
  expect(kind).toBe('2d');
  await page.locator('[data-act="startCase"][data-arg="manor"]').first().click();
  await page.locator('[data-act="coldSkip"]').click();
  await expect(page.locator('.clue-tray .clue-pill')).toHaveCount(8);
  expect(errs).toEqual([]);
});
