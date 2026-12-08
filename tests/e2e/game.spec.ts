import fs from 'node:fs';
import { expect, test } from '@playwright/test';

fs.mkdirSync('qa-artifacts', { recursive: true });

test('GLAM SORT! full Block-Blast flow: title -> 3-tap tutorial -> pair glow -> fever clear -> next level', async ({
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

  // Tap 2 lattes -> verify 2-in-tray magnetic pair glow activates on the dock!
  await page.locator('.item-btn.guide').first().click();
  await page.locator('.item-btn.guide').first().click();
  await expect(page.locator('.tray-slot.pair-ready')).toHaveCount(2);
  await page.screenshot({ path: 'qa-artifacts/v3-02b-pair-glow.png' });

  // Tap 3rd latte -> blast clears triple + raises score
  await page.locator('.item-btn.guide').first().click();
  await expect(page.locator('.prog-wrap span')).toHaveText('1/8');

  // Chain magnets to trigger FEVER mode and capture mid-fever + win screens
  for (let k = 0; k < 2; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(45);
  }
  await expect(page.locator('.shell.fever')).toBeVisible();
  await page.screenshot({ path: 'qa-artifacts/v3-02c-fever.png' });

  for (let k = 0; k < 5; k += 1) {
    await page.evaluate(() => window.__QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
    await page.waitForTimeout(40);
  }
  await expect(page.locator('.pill-tag.win')).toContainText('LEVEL 1 CLEAR');
  await page.screenshot({ path: 'qa-artifacts/v3-03-win.png' });

  await page.locator('[data-act="nextLevel"]').click();
  await expect(page.locator('.lv-chip')).toHaveText('LV 2');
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
