import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CLIPS } from '../../src/view/clips';

const PHONE = { width: 390, height: 844 };

/** Holds back every picture of a tile until `release`. */
async function slowTiles(page: Page): Promise<() => void> {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/items/*.webp', async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}
const blankTiles = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLImageElement>('.cg-tile-img')].filter((i) => !i.hidden && i.naturalWidth === 0)
        .length,
  );

test('the board opens with a picture on every tile, and the rest is asked for after that', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await page.setViewportSize(PHONE);
  const release = await slowTiles(page);
  await page.goto('/?cg=1');
  await expect.poll(() => asked.filter((f) => f.startsWith('/items/')).length).toBeGreaterThan(5);
  await expect(page.locator('.cg-tile')).toHaveCount(0);
  const sounds = (): number => asked.filter((f) => f.endsWith('.mp3')).length;
  expect(sounds(), 'no sound holds the pictures up').toBe(0);
  release();
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  expect(await blankTiles(page)).toBe(0);
  await expect.poll(sounds).toBe(CLIPS.length);
  expect(new Set(asked.filter((f) => /-(wide|portrait)\.webp/.test(f))).size, 'one backdrop').toBe(1);
});

test('pictures that never come do not keep the game shut', async ({ page }) => {
  await slowTiles(page);
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  await page.locator('.cg-tile.guide').first().click();
  await expect(page.locator('[data-card]')).toHaveCount(1);
});

test('nothing plays before the first tap', async ({ page }) => {
  await page.addInitScript(() => {
    const start = (): string => (document.documentElement.dataset['played'] = 'yes');
    Object.defineProperty(AudioBufferSourceNode.prototype, 'start', { value: start });
  });
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  await page.waitForTimeout(1500);
  await page.keyboard.press('s');
  await expect(page.locator('html')).not.toHaveAttribute('data-played');
  await page.locator('.cg-tile.playable').first().click();
  await expect(page.locator('html')).toHaveAttribute('data-played', 'yes');
});

test('the longest wait for pictures counts once, also when the portal answers late', async ({ page }) => {
  await slowTiles(page);
  await page.addInitScript(() => {
    const init = (): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, 2500));
    Object.assign(window, { CrazyGames: { SDK: { init, data: { getItem: () => null, setItem: () => undefined } } } });
  });
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
  // 3 seconds in all. Counted twice it would be 5.5.
  expect(await page.evaluate(() => performance.now())).toBeLessThan(5000);
});
