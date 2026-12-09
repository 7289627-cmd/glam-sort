import fs from 'node:fs';
import { expect, test } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

test('GLAM SORT! Full-Screen Candy-Crush Saga World -> Shop/Daily -> Stage 1 -> Big 4x4 Stage 2 -> Progress', async ({
  page,
}) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?qa=1');
  await expect(page.locator('h1')).toHaveText('GLAM SORT!');
  await expect(page.locator('.saga-screen')).toBeVisible();
  await expect(page.locator('.m-node')).toHaveCount(12);
  await page.screenshot({ path: 'qa-artifacts/v3-01-saga-world.png' });

  // Open Daily Rewards -> claim Day 1 gift!
  await page.locator('[data-act="openDaily"]').click();
  await expect(page.locator('.day-grid')).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/v3-01b-daily.png' });
  await page.locator('[data-act="claimDaily"]').click();
  await page.locator('[data-act="openMap"]').click();

  // Open Boutique Shop -> verify themes & coin refills!
  await page.locator('[data-act="openShop"]').click();
  await expect(page.locator('.theme-grid')).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/v3-01c-shop.png' });
  await page.locator('[data-act="openMap"]').click();

  // Play Stage 1 -> complete 3-wave stage -> advance to Big 4x4 Stage 2!
  await page.locator('[data-act="start"]').click();
  await expect(page.locator('.cabinet.grid-3 .cell')).toHaveCount(9);
  for (let i = 0; i < 3; i += 1) await page.locator('.item-btn.guide').first().click();
  for (let k = 0; k < 23; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(18);
  }
  await expect(page.locator('.pill-tag.win')).toContainText('STAGE 1 CLEAR');

  await page.locator('[data-act="nextLevel"]').click();
  await expect(page.locator('.cabinet.grid-4 .cell')).toHaveCount(16);
  await page.locator('[data-act="openMap"]').click();
  await expect(page.locator('.m-node.done')).toHaveCount(1);
  await expect(page.locator('.m-node.current .m-disc')).toHaveText('2');
  await expect(page.locator('.streak-pill')).toContainText('1 WIN');
  await page.screenshot({ path: 'qa-artifacts/v3-05-saga-progress.png' });
  expect(errs).toEqual([]);
});

test('multi-viewport fit sweep: Saga World + Big 4x4 board on phone (390x844), iPhone SE (375x667), split (900x560)', async ({
  page,
}) => {
  for (const [name, w, h] of [
    ['phone-390x844', 390, 844],
    ['se-375x667', 375, 667],
    ['split-900x560', 900, 560],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?qa=1');
    await expect(page.locator('.saga-dock')).toBeVisible();
    await page.screenshot({ path: `qa-artifacts/v3-saga-${name}.png` });
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'nextLevel' }));
    await expect(page.locator('.cabinet.grid-4')).toBeVisible();
    const dock = await page.locator('.dock').boundingBox();
    expect(dock, `${name} dock`).not.toBeNull();
    if (dock) expect(dock.y + dock.height, `${name} fits vertically`).toBeLessThanOrEqual(h + 2);
  }
});
