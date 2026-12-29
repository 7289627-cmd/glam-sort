import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { fillTray, middle, openGame, state, stopClock } from './finger';
import type { Spot } from './finger';

test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });

/** A corner that no other tile covers, found the way a player does: by looking. */
function inSight(page: Page, selector: string): Promise<Spot> {
  return page.evaluate((sel) => {
    const level = (el: Element): number => Number(getComputedStyle(el).zIndex);
    const tiles = [...document.querySelectorAll('[data-tile]')];
    const on = (el: Element, x: number, y: number): boolean => {
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      for (const [u, v] of [
        [0.5, 0.5],
        [0.2, 0.2],
        [0.8, 0.2],
        [0.2, 0.8],
        [0.8, 0.8],
      ] as const) {
        const [x, y] = [r.left + r.width * u, r.top + r.height * v];
        if (!tiles.some((t) => level(t) > level(el) && on(t, x, y))) return { x, y };
      }
    }
    throw Error(`Nothing in sight: ${sel}`);
  }, selector);
}

for (const input of ['touch', 'mouse'] as const) {
  test(`a tile that cannot be taken yet shows why (${input})`, async ({ page }) => {
    const { tap } = await openGame(page, { unlockedStage: 3 });
    await stopClock(page);
    const before = await state(page);
    const press = async (selector: string): Promise<void> => {
      const at = await inSight(page, selector);
      if (input === 'touch') await tap(at.x, at.y);
      else await page.mouse.click(at.x, at.y);
    };
    for (const [name, selector] of [
      ['ice', '.cg-tile.iced:not(.blocked)'],
      ['hidden', '.cg-tile.mystery'],
      ['covered', '.cg-tile.blocked:not(.mystery):not(.iced)'],
    ] as const) {
      await press(selector);
      await expect(page.locator(name === 'ice' ? '.shiver' : '.nudge').first()).toBeVisible();
      await expect(page.locator('.cg-say')).toHaveText(
        name === 'ice' ? 'Make any match to melt ice' : 'Take the tiles on top first',
      );
      await page.screenshot({ path: `qa-artifacts/touch-not-yet-${name}-${input}.png` });
      await page.clock.runFor(3000);
      await expect(page.locator('.cg-say, .shiver, .nudge')).toHaveCount(0);
    }
    const after = await state(page);
    expect([after.tray, after.tiles, after.combo]).toEqual([before.tray, before.tiles, before.combo]);
  });
}

test('a double tap takes one tile and one booster', async ({ page }) => {
  const { tap } = await openGame(page);
  const guide = await middle(page, '.cg-tile.guide');
  await stopClock(page);
  await tap(guide.x, guide.y);
  await page.clock.runFor(200);
  await tap(guide.x, guide.y);
  expect((await state(page)).tray).toHaveLength(1);
  for (const id of ['magnet', 'shuffle'] as const) {
    const at = await middle(page, `[data-arg="${id}"]`);
    await tap(at.x, at.y);
    await page.clock.runFor(200);
    await tap(at.x, at.y);
    await page.clock.runFor(800);
    expect((await state(page)).charges[id]).toBe(1);
    await tap(at.x, at.y);
    await expect.poll(async () => (await state(page)).charges[id]).toBe(0);
  }
});

test('ten open tiles tapped 100 ms apart are all taken', async ({ page }) => {
  const { tap } = await openGame(page, { unlockedStage: 15 });
  const start = await state(page);
  // Three of a kind at a time, so the tray never fills.
  const uids = await page.evaluate(() => {
    const tiles = window.__CG_QA__?.state().tiles ?? [];
    const open = tiles.filter((t) => document.querySelector(`[data-tile="${t.uid}"]:enabled`) !== null);
    const same = (kind: string): typeof open => open.filter((t) => t.kind === kind).slice(0, 3);
    const threes = open.map((t) => same(t.kind)).filter((set) => set.length === 3);
    const sets = new Set(threes.flat().map((t) => t.uid));
    return [...sets, ...open.map((t) => t.uid).filter((uid) => !sets.has(uid))].slice(0, 10);
  });
  const spots = await Promise.all(uids.map((uid) => middle(page, `[data-tile="${uid}"]`)));
  expect(spots).toHaveLength(10);
  for (const at of spots) {
    await tap(at.x, at.y, 30);
    await page.waitForTimeout(65);
  }
  expect((await state(page)).tiles).toHaveLength(start.tiles.length - 10);
});

test('PLAY leaves the daily, and a reload brings back the board and the Tray Full card', async ({ page }) => {
  const { tap } = await openGame(page);
  const press = async (selector: string): Promise<void> => {
    const at = await middle(page, selector);
    await tap(at.x, at.y);
    await page.waitForTimeout(150);
  };
  await press('[data-cg-tab="daily"]');
  await press('.cg-tile:enabled');
  const daily = await state(page);
  expect(daily).toMatchObject({ mode: 'daily', tray: { length: 1 } });
  await press('[data-cg-tab="play"]');
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 1');
  await press('[data-cg-tab="daily"]');
  await page.reload();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('DAILY');
  await expect(page.locator('[data-card]')).toHaveCount(1);
  expect((await state(page)).tiles).toEqual(daily.tiles);
  const open = await fillTray(page, 6);
  await page.evaluate((uid) => window.__CG_QA__?.dispatch({ type: 'pick', tileUid: uid }), open[0] ?? 0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'KEEP THE DAILY GOING?' })).toBeVisible();
  await expect(page.locator('[data-card]')).toHaveCount(7);
  await page.addInitScript(() => localStorage.setItem('glam_sort_cg_boards_v1', 'broken'));
  await page.reload();
  await expect(page.locator('[data-cg-stage-lbl]')).toHaveText('STAGE 1');
  await expect(page.locator('.cg-tile')).toHaveCount(27);
});
