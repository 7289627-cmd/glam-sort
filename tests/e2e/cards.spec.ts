import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { fillTray, landTiles, openGame, state } from './finger';
import { clearStage } from './phone-bridge';

/** Presses a button of a card and, in the same moment, the first open tile of the board that comes up. */
const pressTwice = (page: Page, button: string): Promise<void> =>
  page.evaluate((selector) => {
    document.querySelector<HTMLElement>(selector)?.click();
    const tile = document.querySelector('[data-tile]:enabled');
    if (!tile) throw Error('No open tile');
    const r = tile.getBoundingClientRect();
    const [clientX, clientY] = [r.left + r.width / 2, r.top + r.height / 2];
    tile.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, clientX, clientY }));
  }, button);

/** Room beside the palettes in the settings card, and whether the words of each stay inside it. */
const palettes = (page: Page): Promise<Readonly<{ left: number; right: number; inside: readonly boolean[] }>> =>
  page.evaluate(() => {
    const card = document.querySelector('.card')?.getBoundingClientRect() ?? new DOMRect();
    const tiles = [...document.querySelectorAll('.theme-tile')];
    const boxes = tiles.map((el) => el.getBoundingClientRect());
    const holds = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      const words = [...el.children].map((child) => child.getBoundingClientRect());
      return words.every((w) => w.left >= r.left && w.right <= r.right);
    };
    return {
      left: Math.min(...boxes.map((r) => r.left)) - card.left,
      right: card.right - Math.max(...boxes.map((r) => r.right)),
      inside: tiles.map(holds),
    };
  });

/** The apps and the full CrazyGames build offer an ad on the losing card, which is the longer line. */
const linesOfAdButton = (page: Page): Promise<number> =>
  page.locator('[data-act="reviveFree"]').evaluate((el) => {
    el.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"></svg> WATCH AD · CONTINUE';
    const words = document.createRange();
    words.selectNodeContents(el);
    const tops = [...words.getClientRects()].filter((r) => r.width > 30).map((r) => Math.round(r.top));
    return new Set(tops).size;
  });

for (const button of ['nextStage', 'resume', 'restart'] as const) {
  test(`a double tap on ${button} takes no tile from the board behind the card`, async ({ page }) => {
    await openGame(page);
    if (button === 'nextStage') await clearStage(page);
    else await page.locator('[data-act="pause"]').click();
    await expect(page.locator(`.card:not(.asleep) [data-act="${button}"]`)).toBeVisible();
    await pressTwice(page, `[data-act="${button}"]`);
    expect(await state(page)).toMatchObject({ modal: { kind: 'none' }, tray: { length: 0 } });
    await page.waitForTimeout(400);
    await page.locator('.cg-tile:enabled').first().click();
    expect((await state(page)).tray, 'a moment later the board plays as always').toHaveLength(1);
  });
}

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [375, 812],
  [390, 844],
] as const) {
  test.describe(`cards on a phone of ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('the palettes stay inside the settings card, words and all', async ({ page }) => {
      await openGame(page);
      await page.locator('[data-act="pause"]').tap();
      await landTiles(page);
      const seen = await palettes(page);
      expect(seen.inside).toEqual([true, true, true, true, true, true]);
      expect(seen.left).toBeGreaterThanOrEqual(12);
      expect(seen.right, 'as much room on the right as on the left').toBeCloseTo(seen.left, 0);
    });

    test('the warning takes the place of the hint, and the losing card keeps its button on one line', async ({
      page,
    }) => {
      await openGame(page);
      const [hint, warning] = [page.locator('.cg-tip'), page.locator('[data-danger-pill]')];
      await expect(hint).toBeVisible();
      const open = await fillTray(page, 6);
      await expect(warning).toBeVisible();
      await expect(hint).toBeHidden();
      await page.evaluate((uid) => window.__CG_QA__?.dispatch({ type: 'pick', tileUid: uid }), open[0] ?? 0);
      await expect(page.getByRole('heading', { name: 'KEEP STAGE 1 GOING?' })).toBeVisible();
      await expect(page.locator('.card .lead')).toHaveText('Put 3 tiles back on the board and play on.');
      expect(await linesOfAdButton(page)).toBe(1);
    });
  });
}

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [390, 844],
  [667, 331],
  [810, 1440],
  [1280, 720],
] as const) {
  // The longest name of all, once with enough stars for it and once without.
  for (const stars of [9, 2]) {
    test(`the shop with ${stars} stars offers one thing with one button at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const boutique = { chandelier: 2, espresso: 1, perfume: 1, handbag: 1, vanity: 1, crown: 1 };
      await openGame(page, { unlockedStage: 12, stars, totalStarsEarned: 47, boutique });
      await page.locator('[data-cg-tab="boutique"]').click();
      await expect(page.locator('.cg-next h2')).toHaveText(/Macaron Bar/);
      const button = page.locator('.cg-next button');
      await expect(button).toHaveText(stars === 9 ? /GET IT FOR 4/ : /PLAY STAGE 12/);
      await page.screenshot({ path: `qa-artifacts/shop-${width}x${height}-${stars}.png` });
      const out = await page.locator('.cg-next, .cg-next *:not(svg *)').evaluateAll((els) =>
        els
          .filter((el) => getComputedStyle(el).display !== 'inline')
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || el.scrollWidth > el.clientWidth + 1;
          })
          .map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(out).toEqual([]);
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    });
  }
}
