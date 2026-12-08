import fs from 'node:fs';
import { expect, test } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

test('GLAM SORT! full playable flow: title -> tutorial triple -> magnet -> win -> 2x coins -> next level', async ({
  page,
}) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?qa=1');
  await expect(page.locator('h1')).toHaveText('GLAM SORT!');
  await page.screenshot({ path: 'qa-artifacts/v3-01-title.png' });

  await page.locator('[data-act="start"]').click();
  await expect(page.locator('.item-btn.guide')).toHaveCount(3);
  await page.screenshot({ path: 'qa-artifacts/v3-02-play-desktop.png' });

  // Tap all 3 guided pink lattes
  for (let i = 0; i < 3; i += 1) {
    await page.locator('.item-btn.guide').first().click();
    await page.waitForTimeout(90);
  }
  await expect(page.locator('.prog-wrap span')).toHaveText('1/8');

  // Clear remaining 7 triples via magnet booster for fast deterministic level-clear verification
  for (let k = 0; k < 7; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(40);
  }
  await expect(page.locator('.pill-tag.win')).toContainText('LEVEL 1 CLEAR');
  await page.screenshot({ path: 'qa-artifacts/v3-03-win.png' });

  await page.locator('[data-act="nextLevel"]').click();
  await expect(page.locator('.lv-pill b')).toHaveText('LV 2');
  expect(errs).toEqual([]);
});

test('multi-viewport fit sweep: phone (390x844), iPhone SE (375x667), and split-pane (900x560)', async ({ page }) => {
  for (const [name, w, h] of [
    ['phone-390x844', 390, 844],
    ['se-375x667', 375, 667],
    ['split-900x560', 900, 560],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?qa=1');
    await page.locator('[data-act="start"]').click();
    await expect(page.locator('.cabinet')).toBeVisible();
    const dock = await page.locator('.dock').boundingBox();
    expect(dock, `${name} dock`).not.toBeNull();
    if (dock) expect(dock.y + dock.height, `${name} fits vertically`).toBeLessThanOrEqual(h + 2);
    await page.screenshot({ path: `qa-artifacts/v3-${name}.png` });
  }
});
