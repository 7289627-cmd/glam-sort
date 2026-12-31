import { expect } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';
import { dailyLayout } from '../../src/core/cg-layouts';
import type { CgSave, CgState } from '../../src/core/cg-types';

export type Finger = Readonly<{ tap: (x: number, y: number, ms?: number) => Promise<void>; page: Page }>;
export type Spot = Readonly<{ x: number; y: number }>;

export async function openGame(page: Page, save: Partial<CgSave> = {}): Promise<Finger> {
  await page.addInitScript((text) => {
    if (localStorage.length === 0) localStorage.setItem('glam_sort_cg_save_v9', text);
  }, JSON.stringify(save));
  await page.clock.install();
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
  await page.waitForTimeout(500);
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const tap = async (x: number, y: number, ms = 30): Promise<void> => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  return { tap, page };
}
// From here on time only passes when a test says so, which keeps a busy PC from changing the result.
export const stopClock = async (page: Page): Promise<void> =>
  page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
export const state = (page: Page): Promise<CgState> =>
  page.evaluate(() => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('Missing QA');
    return qa.state();
  });
export async function middle(page: Page, selector: string): Promise<Spot> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw Error(`Not on screen: ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** Takes tiles that make no match until `size` lie in the tray. Returns the open tiles left that make none either. */
export function fillTray(page: Page, size: number): Promise<readonly number[]> {
  return page.evaluate((wanted) => {
    const qa = window.__CG_QA__;
    if (!qa) throw Error('Missing QA');
    const safe = (): readonly number[] => {
      const { tray, tiles } = qa.state();
      const held = (kind: string): number => tray.filter((t) => t.kind === kind).length;
      const isOpen = (uid: number): boolean => document.querySelector(`[data-tile="${uid}"]:enabled`) !== null;
      return tiles.filter((t) => held(t.kind) < 2 && isOpen(t.uid)).map((t) => t.uid);
    };
    while (qa.state().tray.length < wanted) qa.dispatch({ type: 'pick', tileUid: safe()[0] ?? 0 });
    return safe();
  }, size);
}

/** What is really on screen: a tile smaller than a fingertip, or one that lies under the header or the dock. */
export const measure = (page: Page): Promise<Readonly<{ smallest: number; hidden: number; loose: number }>> =>
  page.evaluate(() => {
    const box = (el: Element | null): DOMRect => el?.getBoundingClientRect() ?? new DOMRect();
    const all = (sel: string): readonly DOMRect[] => [...document.querySelectorAll(sel)].map(box);
    const top = Math.max(...all('.cg-topbar, .cg-stage-pill, .cg-fever-pill').map((r) => r.bottom));
    const end = Math.min(...all('.cg-tip, .cg-dock').map((r) => r.top));
    const tiles = all('.cg-tile');
    return {
      smallest: Math.min(...tiles.map((r) => r.width)),
      hidden: tiles.filter((r) => r.top < top || r.bottom > end || r.left < 0 || r.right > window.innerWidth).length,
      loose: all('.cg-tray-slot, .cg-boost, .cg-tab, .cg-ic-btn').filter(
        (r) => r.left < 0 || r.right > window.innerWidth || r.top < 0 || r.bottom > window.innerHeight,
      ).length,
    };
  });

/** Where the tiles end up counts, not where they fly in from. */
export const landTiles = (page: Page): Promise<void> =>
  page.evaluate(() => {
    for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().iterations === 1) a.finish();
  });

/** Today's Daily has another picture tomorrow. */
export const dailyTiles = (): number => dailyLayout(new Date().toISOString().slice(0, 10)).slots.length;
