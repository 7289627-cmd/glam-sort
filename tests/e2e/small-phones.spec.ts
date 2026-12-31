import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { landTiles, measure, openGame } from './finger';

for (const [width, height, least] of [
  [390, 664, 40],
  [360, 640, 36],
  [375, 553, 35.5],
  [430, 745, 44],
  [390, 844, 43.5],
] as const) {
  test.describe(`a phone browser with ${width}x${height} left`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`every board has tiles of ${least} px or more, all of them in sight`, async ({ page }) => {
      test.slow();
      await openGame(page, { unlockedStage: 36 });
      for (let stage = 0; stage <= 36; stage += 1) {
        await page.evaluate((n) => {
          window.__CG_QA__?.dispatch(n === 0 ? { type: 'startDaily' } : { type: 'startStage', stage: n });
        }, stage);
        await landTiles(page);
        const name = stage === 0 ? 'the daily' : `stage ${stage}`;
        const seen = await measure(page);
        expect.soft(seen.smallest, name).toBeGreaterThanOrEqual(least);
        expect.soft([seen.hidden, seen.loose], `${name}: tiles and buttons out of sight`).toEqual([0, 0]);
      }
      await page.screenshot({ path: `qa-artifacts/small-phone-${width}x${height}.png` });
      await page.locator('[data-act="pause"]').tap();
      await expect(page.locator('.modal-backdrop .card')).toBeVisible();
      await expect(page.locator('.keys')).toBeHidden();
    });
  });
}

test('stage 19 follows on stage 18, and STAGES opens where the player is', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.addInitScript(() => localStorage.setItem('glam_sort_cg_save_v9', JSON.stringify({ unlockedStage: 19 })));
  await page.goto('/?cg=1');
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 19');
  await expect(page.locator('.cg-tile')).toHaveCount(51);
  await page.locator('[data-cg-tab="map"]').click();
  await expect(page.locator('.cg-stage-card')).toHaveCount(36);
  await expect(page.locator('.cg-stage-card.open')).toHaveCount(19);
  await expect(page.locator('.cg-stage-card.current')).toBeInViewport();
  await expect(page.locator('.cg-tour')).toHaveCount(0);
});

test('P opens and closes the settings, which name the keys on a computer', async ({ page }) => {
  await openGame(page);
  await page.keyboard.press('p');
  await expect(page.locator('.keys')).toContainText('P Settings');
  await page.keyboard.press('p');
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.keys')).toBeVisible();
});

for (const [width, height] of [
  [1280, 720],
  [907, 510],
  [390, 844],
  [360, 640],
] as const) {
  test(`very long numbers leave the combo in sight at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const save = { unlockedStage: 9, stars: 99_999, totalStarsEarned: 120_000, bestScore: 12_345_678 };
    await openGame(page, save);
    await expect(page.locator('[data-stars]')).toHaveText('99.9k');
    await expect(page.locator('[data-best]')).toHaveText('12.3M');
    const overlap = await page.evaluate(() => {
      const box = (sel: string): DOMRect => document.querySelector(sel)?.getBoundingClientRect() ?? new DOMRect();
      const [combo, stars, logo] = [box('.cg-fever-pill'), box('.cg-stat.gold'), box('.cg-mini-logo')];
      const across = (a: DOMRect, b: DOMRect): boolean =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return [across(combo, stars), across(logo, stars)];
    });
    expect(overlap).toEqual([false, false]);
  });
}

/** Notes the callouts painted on the canvas: the last text and how high on the page it got. */
const watchCallouts = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    type Draw = (this: CanvasRenderingContext2D, text: string, x: number, y: number) => void;
    const proto: { fillText: Draw } = CanvasRenderingContext2D.prototype;
    const draw = proto.fillText;
    proto.fillText = function (text, x, y) {
      const { dataset } = document.body;
      // The words over the gift change from time to time. The gift stands 22 under them.
      const gift = text.startsWith('+1 ');
      const top =
        (this.getTransform().transformPoint({ x, y: gift ? y - 22 : y }).y / this.canvas.height) * window.innerHeight -
        30;
      if (gift || text.includes('LEFT')) {
        dataset['highest'] = String(Math.min(Number(dataset['highest'] ?? 9999), top));
        dataset['note'] = text;
      }
      draw.call(this, text, x, y);
    };
  });

test('the upgrade message stays inside the room, and a double tap buys once', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await watchCallouts(page);
  await openGame(page, { unlockedStage: 4, stars: 8, totalStarsEarned: 8 });
  await page.locator('[data-cg-tab="boutique"]').click();
  await page.locator('.cg-next-buy').dblclick();
  await page.waitForTimeout(1600);
  const room = await page.locator('.cg-room-canvas').boundingBox();
  const highest = Number(await page.locator('body').getAttribute('data-highest'));
  expect(highest).toBeGreaterThan(room?.y ?? 9999);
  expect(highest).toBeLessThan(720);
  await expect(page.locator('[data-stars]')).toHaveText('7');
});

test('a double tap on the last thing the stars can buy does not press PLAY, which then stands there', async ({
  page,
}) => {
  await openGame(page, { unlockedStage: 4, stars: 2, totalStarsEarned: 8 });
  await page.locator('[data-cg-tab="boutique"]').click();
  await page.locator('.cg-next-buy').click();
  await page.waitForTimeout(600);
  await page.locator('.cg-next-buy').dblclick();
  await expect(page.locator('.cg-room-play')).toBeVisible();
  await expect(page.locator('[data-stars]')).toHaveText('0');
});

test('a booster that has run out says so', async ({ page }) => {
  await watchCallouts(page);
  await openGame(page);
  for (let i = 0; i < 3; i += 1) {
    await page.locator('[data-arg="shuffle"]').click();
    await page.waitForTimeout(600);
  }
  await expect(page.locator('body')).toHaveAttribute('data-note', 'NO SHUFFLES LEFT');
});
