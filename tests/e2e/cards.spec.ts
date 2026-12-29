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
    await expect(page.locator(`[data-act="${button}"]`)).toBeVisible();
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

test('every price in the boutique is on one line on an upright tablet', async ({ page }) => {
  await page.setViewportSize({ width: 810, height: 1440 });
  await openGame(page, {
    unlockedStage: 12,
    stars: 20,
    totalStarsEarned: 47,
    boutique: { chandelier: 2, espresso: 2, perfume: 1, handbag: 1, vanity: 2, crown: 1 },
  });
  await page.locator('[data-cg-tab="boutique"]').click();
  for (const width of [768, 810, 900]) {
    await page.setViewportSize({ width, height: 1440 });
    const prices = await page.locator('.st-cost').evaluateAll((els) =>
      els.map((el) => {
        const plate = el.closest('.st-info')?.getBoundingClientRect() ?? new DOMRect();
        const r = el.getBoundingClientRect();
        return r.height < 26 && el.scrollWidth <= el.clientWidth && r.left >= plate.left && r.right <= plate.right;
      }),
    );
    expect(prices, `${width} wide`).toEqual([true, true, true, true, true, true]);
  }
});
