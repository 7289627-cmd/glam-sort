import fs from 'node:fs';
import { expect, test } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

test('GLAM SORT! Saga Map -> 3x3 Stage 1 -> Stage Clear -> big 4x4 Stage 2 + path progression', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?qa=1');
  await expect(page.locator('h1')).toHaveText('GLAM SORT!');
  await expect(page.locator('.saga-board')).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/v3-01-saga-map.png' });

  await page.locator('[data-act="start"]').click();
  await expect(page.locator('.cabinet.grid-3 .cell')).toHaveCount(9);
  await expect(page.locator('.item-btn.guide')).toHaveCount(3);
  await page.screenshot({ path: 'qa-artifacts/v3-02-stage1-3x3.png' });

  // Tap 3 guided pink lattes
  for (let i = 0; i < 3; i += 1) {
    await page.locator('.item-btn.guide').first().click();
  }
  await expect(page.locator('.wave-cnt')).toHaveText('1/6');

  // Clear Wave 1 (5 left) + Wave 2 (8) + Wave 3 (10) = 23 magnets -> Stage 1 Clear!
  for (let k = 0; k < 23; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(18);
  }
  await expect(page.locator('.pill-tag.win')).toContainText('STAGE 1 CLEAR');
  await page.screenshot({ path: 'qa-artifacts/v3-03-win.png' });

  // Advance to Stage 2 -> verify BIG 4x4 jewel grid (16 cells!)
  await page.locator('[data-act="nextLevel"]').click();
  await expect(page.locator('.cabinet.grid-4 .cell')).toHaveCount(16);
  await page.screenshot({ path: 'qa-artifacts/v3-04-stage2-4x4.png' });

  // Open Saga Map -> verify Stage 1 shows earned stars and Stage 2 is now current!
  await page.locator('[data-act="openMap"]').click();
  await expect(page.locator('.m-node.done')).toHaveCount(1);
  await expect(page.locator('.m-node.current .m-disc')).toHaveText('2');
  await page.screenshot({ path: 'qa-artifacts/v3-05-saga-progress.png' });
  expect(errs).toEqual([]);
});

test('multi-viewport fit sweep on big 4x4 board: phone (390x844), iPhone SE (375x667), and split-pane (900x560)', async ({
  page,
}) => {
  for (const [name, w, h] of [
    ['phone-390x844', 390, 844],
    ['se-375x667', 375, 667],
    ['split-900x560', 900, 560],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?qa=1');
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'nextLevel' }));
    await expect(page.locator('.cabinet.grid-4')).toBeVisible();
    const dock = await page.locator('.dock').boundingBox();
    expect(dock, `${name} dock`).not.toBeNull();
    if (dock) expect(dock.y + dock.height, `${name} fits vertically`).toBeLessThanOrEqual(h + 2);
    await page.screenshot({ path: `qa-artifacts/v3-4x4-${name}.png` });
  }
});
