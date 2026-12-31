import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const KEY = 'glam_sort_cg_save_v9';
const SAVED = JSON.stringify({ unlockedStage: 9, stars: 14, totalStarsEarned: 24, boutique: { chandelier: 2 } });

const winStage = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const qa = window.__CG_QA__;
    for (let g = 0; g < 40 && qa?.state().modal.kind !== 'clear'; g += 1) {
      qa?.dispatch({ type: 'booster', id: 'magnet', free: true });
    }
  });
const stored = (page: Page): Promise<unknown> =>
  page.evaluate((key): unknown => JSON.parse(localStorage.getItem(key) ?? '{}'), KEY);

test('one tap in an older tab keeps what another tab won and bought', async ({ context }) => {
  const [old, busy] = [await context.newPage(), await context.newPage()];
  await old.goto('/?cg=1');
  await old.evaluate(([key, save]) => localStorage.setItem(key, save), [KEY, SAVED] as const);
  for (const page of [old, busy]) {
    await page.goto('/?cg=1');
    await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 9');
  }
  await winStage(busy);
  // The card comes up a moment later and covers the tabs, so its own button is pressed.
  await busy.locator('[data-act="nextStage"]').first().click();
  await busy.locator('[data-cg-tab="boutique"]').click();
  // A nervous double tap buys one upgrade.
  await busy.locator('[data-station="espresso"]').dblclick();
  const won = { unlockedStage: 10, stars: 16, totalStarsEarned: 27, boutique: { chandelier: 2, espresso: 1 } };
  expect(await stored(busy)).toMatchObject(won);

  await old.locator('[data-act="mute"]').first().click();
  expect(await stored(old)).toMatchObject({ ...won, muted: true });
  await expect(old.locator('[data-stars]')).toHaveText('16');
  await old.reload();
  await expect(old.locator('[data-cg-stage-lbl]')).toHaveText('HARD STAGE 10');
});

/** What the browser says when this tab comes to the front. */
const comeBack = (page: Page): Promise<unknown> =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const board = (page: Page): Promise<unknown> =>
  page.evaluate(() => {
    const s = window.__CG_QA__?.state();
    return s && [s.spec.wave, s.score, s.tray, s.tiles, s.charges, s.tierIndex, s.modal.kind];
  });

test('an older tab goes on with the board of a newer one, unless it was played on itself', async ({ context }) => {
  const [old, busy] = [await context.newPage(), await context.newPage()];
  for (const page of [old, busy]) {
    await page.goto('/?cg=1');
    await expect(page.locator('.cg-tile').first()).toBeVisible();
  }
  await winStage(busy);
  await busy.locator('[data-act="nextStage"]').first().click();
  await expect(busy.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 2');
  // A board that just came up takes no taps for a moment.
  await busy.waitForTimeout(400);
  await busy.evaluate(() => window.__CG_QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
  await busy.locator('.cg-tile.playable:enabled').first().click();
  const played = await board(busy);
  await comeBack(old);
  expect(await board(old)).toEqual(played);
  await expect(old.locator('.cg-tray-slots [data-card]')).toHaveCount(1);
  await old.locator('.cg-tile.playable:enabled').first().click();
  await busy.locator('.cg-tile.playable:enabled').last().click();
  const own = await board(old);
  await comeBack(old);
  expect(await board(old)).toEqual(own);
});

test('the stages page opened after midnight shows the new daily', async ({ page }) => {
  await page.clock.install({ time: '2026-12-25T23:58:00Z' });
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
  await page.evaluate(() => window.__CG_QA__?.dispatch({ type: 'startDaily', dayKey: '2026-12-25' }));
  await winStage(page);
  await page.locator('[data-act="nextStage"]').first().click();
  await page.locator('[data-cg-tab="map"]').click();
  await expect(page.locator('.cg-daily-banner')).toContainText('REPLAY DAILY');
  await page.locator('[data-cg-tab="play"]').click();
  await page.clock.setSystemTime('2026-12-26T00:03:00Z');
  await page.locator('[data-cg-tab="map"]').click();
  await expect(page.locator('.cg-daily-banner')).not.toContainText('REPLAY DAILY');
});
