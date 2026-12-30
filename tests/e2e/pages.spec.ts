import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function openAt(page: Page, unlockedStage: number, tab: 'map' | 'boutique'): Promise<void> {
  await page.goto('/?cg=1');
  await page.evaluate((n) => {
    localStorage.setItem('glam_sort_cg_save_v9', JSON.stringify({ unlockedStage: n }));
  }, unlockedStage);
  await page.reload();
  await expect(page.locator('.cg-tile').first()).toBeVisible();
  await page.locator(`[data-cg-tab="${tab}"]`).click();
}

for (const [width, height] of [
  [390, 700],
  [360, 560],
  [667, 331],
  [1280, 720],
] as const) {
  test(`the stage list shows the current stage and no half daily card at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const stage of [1, 4, 6, 7, 12, 36]) {
      await openAt(page, stage, 'map');
      await expect(page.locator('.cg-stage-card.current .sc-num')).toHaveText(`STAGE ${stage}`);
      const seen = await page.evaluate(() => {
        const box = (sel: string): DOMRect => document.querySelector(sel)?.getBoundingClientRect() ?? new DOMRect();
        const [view, daily, card] = [box('.cg-map-view'), box('.cg-daily-banner'), box('.cg-stage-card.current')];
        return {
          dailyWhole: daily.top >= view.top - 1 || daily.bottom <= view.top + 1,
          cardInside: card.top >= view.top - 1 && card.bottom <= view.bottom + 1,
        };
      });
      expect.soft(seen, `stage ${stage}`).toEqual({ dailyWhole: true, cardInside: true });
    }
  });
}

test('PLAY STAGE in the shop has room for its words on an upright iPad', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openAt(page, 36, 'boutique');
  await expect(page.locator('.cg-next button')).toHaveCount(1);
  const room = await page.locator('.cg-room-play').evaluate((el) => {
    const words = document.createRange();
    words.selectNodeContents(el);
    const [button, text] = [el.getBoundingClientRect(), words.getBoundingClientRect()];
    return Math.min(text.left - button.left, button.right - text.right);
  });
  expect(room).toBeGreaterThanOrEqual(14);
});
