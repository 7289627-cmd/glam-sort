import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { fillTray } from './finger';

const open = async (page: Page, save: object): Promise<void> => {
  await page.addInitScript((text) => localStorage.setItem('glam_sort_cg_save_v9', text), JSON.stringify(save));
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
};
const clearStage = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const qa = window.__CG_QA__;
    for (let i = 0; i < 40 && qa?.state().modal.kind !== 'clear'; i += 1)
      qa?.dispatch({ type: 'booster', id: 'magnet', free: true });
  });
const fits = (card: Locator): Promise<boolean> =>
  card.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const texts = [...el.querySelectorAll('.cta-btn, .pill-tag, h2, p')];
    return (
      box.top >= 0 &&
      box.bottom <= innerHeight &&
      el.scrollHeight <= el.clientHeight + 1 &&
      texts.every((t) => t.scrollWidth <= t.clientWidth + 1 || getComputedStyle(t).display === 'inline')
    );
  });
const RICH = { undo: 0, magnet: 0, shuffle: 0 };

for (const [width, height] of [
  [390, 700],
  [320, 568],
  [844, 390],
  [1280, 720],
] as const) {
  test(`a hard stage says so before, during and after it at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // No star to spend, so the win card shows the score and the wins in a row.
    const boutique = { chandelier: 2, espresso: 2, perfume: 2, handbag: 2, vanity: 2, crown: 2 };
    await open(page, { unlockedStage: 17, winStreak: 1, bonus: RICH, boutique });
    await clearStage(page);
    const card = page.locator('.cg-clear-card');
    await expect(card).toContainText('PLAY STAGE 18 · SUPER HARD');
    await expect(card.locator('.cg-win-row i.lit')).toHaveCount(2);
    await page.waitForTimeout(1900);
    await page.screenshot({ path: `qa-artifacts/hard-before-${width}x${height}.png` });
    expect(await fits(card), 'nothing of the card is cut off').toBe(true);
    await card.locator('[data-act="nextStage"]').click();

    const name = page.locator('[data-cg-stage-lbl]');
    await expect(name).toHaveText('SUPER HARD 18');
    const inside = await name.evaluate((el) => {
      const [a, b] = [el.getBoundingClientRect(), el.parentElement?.getBoundingClientRect()];
      return b !== undefined && a.left >= b.left - 1 && a.right <= b.right + 1 && a.right <= innerWidth;
    });
    expect(inside, 'the name stays in its place').toBe(true);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `qa-artifacts/hard-play-${width}x${height}.png` });

    await clearStage(page);
    await expect(card).toContainText('SUPER HARD STAGE 18 CLEAR!');
    await expect(card).toContainText('3 wins in a row: +1 free magnet');
    await page.waitForTimeout(1900);
    await page.screenshot({ path: `qa-artifacts/hard-after-${width}x${height}.png` });
    expect(await fits(card), 'nothing of the card is cut off').toBe(true);
    await card.locator('[data-act="nextStage"]').click();

    await page.locator('[data-cg-tab="map"]').click();
    await expect(page.locator('.sc-meta.hard')).toHaveCount(9);
    await page.screenshot({ path: `qa-artifacts/hard-list-${width}x${height}.png` });
  });

  test(`the losing card offers to go on or to start again at once at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, { unlockedStage: 10, winStreak: 4, bonus: RICH });
    const left = await fillTray(page, 6);
    await page.locator(`[data-tile="${left[0] ?? 0}"]`).dispatchEvent('pointerdown', { isPrimary: true, button: 0 });
    const card = page.locator('.card');
    await expect(card).toContainText('keep your 4 wins in a row');
    await expect(card).toContainText('0 of 19 matches');
    await expect(card.getByRole('button')).toHaveCount(2);
    await expect(page.locator('.card.asleep')).toHaveCount(0);
    await page.screenshot({ path: `qa-artifacts/hard-lost-${width}x${height}.png` });
    expect(await fits(card), 'nothing of the card is cut off').toBe(true);
    await card.getByRole('button', { name: 'TRY AGAIN' }).click();
    await expect(card).toHaveCount(0);
    await expect(page.locator('.cg-tile')).toHaveCount(57);
    expect(await page.evaluate(() => window.__CG_QA__?.state().save.winStreak)).toBe(0);
  });
}
