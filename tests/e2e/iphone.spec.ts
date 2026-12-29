import { devices, expect, test } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';
import { middle, state } from './finger';

const { userAgent, viewport, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
test.use({ userAgent, viewport, deviceScaleFactor, isMobile, hasTouch });

const open = async (page: Page): Promise<void> => {
  await page.goto('/?cg=1');
  await expect(page.locator('.cg-tile').first()).toBeVisible();
};

/** A page in a frame on an iPhone: its own storage is empty at every visit. claude.ai keeps texts beside it. */
async function forgetfulFrame(page: Page): Promise<Map<string, string>> {
  const kept = new Map<string, string>();
  await page.exposeFunction('keptRead', (path: string) => kept.get(path) ?? null);
  await page.exposeFunction('keptWrite', (path: string, text: string) => void kept.set(path, text));
  await page.addInitScript(() => {
    localStorage.clear();
    const call = (name: string, ...args: readonly string[]): Promise<unknown> => {
      const ask: unknown = Reflect.get(window, name);
      return Promise.resolve(typeof ask === 'function' ? Reflect.apply(ask, window, args) : undefined);
    };
    const metadata = { fromCache: false, hasPendingWrites: false };
    const doc = (path: string): object => ({
      set: (body: { text: string }) => call('keptWrite', path, body.text),
      onSnapshot: (next: (s: object) => void) => {
        void call('keptRead', path).then((text) =>
          next({ data: () => (text === null ? undefined : { text }), metadata }),
        );
        return () => undefined;
      },
    });
    const parts: Readonly<Record<string, object>> = { db: { doc }, user: { id: () => Promise.resolve('me') } };
    Object.assign(window, { claude: { use: (part: string) => Promise.resolve(parts[part] ?? null) } });
  });
  return kept;
}

test('a frame that forgets everything opens with the board and the points where claude.ai keeps them', async ({
  page,
}) => {
  const kept = await forgetfulFrame(page);
  await open(page);
  await page.locator('.cg-tile.guide').first().tap();
  await page.evaluate(() => window.__CG_QA__?.dispatch({ type: 'booster', id: 'magnet', free: true }));
  const before = await state(page);
  expect(before.score).toBeGreaterThan(0);
  const board = JSON.stringify(before.tiles);
  await expect.poll(() => [...kept.values()].some((text) => text.includes(board))).toBe(true);
  await page.reload();
  await expect(page.locator('.cg-tile').first()).toBeVisible();
  const after = await state(page);
  expect(JSON.stringify(after.tiles)).toBe(board);
  expect([after.score, after.save.stars]).toEqual([before.score, before.save.stars]);
});

/** Two fingers that move apart, sideways, around the middle of this part. Returns how far the page zoomed. */
async function spreadOn(page: Page, finger: CDPSession, part: string): Promise<number> {
  const { y } = await middle(page, part);
  const at = (d: number) => [
    { x: 195 - d, y, id: 1 },
    { x: 195 + d, y, id: 2 },
  ];
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(20) });
  for (let d = 30; d <= 170; d += 10) {
    await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(d) });
    await page.waitForTimeout(16);
  }
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(200);
  return page.evaluate(() => window.visualViewport?.scale ?? 0);
}

test('two spread fingers never zoom the game, and the stage list still scrolls', async ({ page }) => {
  // Safari ignores these words of the page, so the test takes them out.
  await page.route('**/?cg=1', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('maximum-scale=1.0, user-scalable=no, ', '');
    await route.fulfill({ response, body });
  });
  await open(page);
  const finger = await page.context().newCDPSession(page);
  for (const part of ['.cg-tabletop', '.cg-tile', '.cg-dock', '.cg-topbar'])
    expect(await spreadOn(page, finger, part), part).toBe(1);
  await page.locator('[data-cg-tab="map"]').tap();
  const list = page.locator('.cg-map-view');
  await expect(list).toBeVisible();
  expect(await spreadOn(page, finger, '.cg-map-view')).toBe(1);
  const { x, y } = await middle(page, '.cg-map-view');
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let d = 20; d <= 200; d += 20) {
    await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - d }] });
    await page.waitForTimeout(16);
  }
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
});

test('a resting finger finds no picture to save, and a button lies flat again after a tap', async ({ page }) => {
  await open(page);
  for (const picture of ['.cg-tab img', '.cg-b-ic img', '.cg-mini-logo', '.flame']) {
    const shown = page.locator(picture).filter({ visible: true }).first();
    if ((await shown.count()) === 0) continue;
    const box = await shown.boundingBox();
    if (!box) throw Error(`Not on screen: ${picture}`);
    const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at), picture).not.toBe('IMG');
  }
  const undo = page.locator('.cg-boost').first();
  await undo.tap();
  await page.waitForTimeout(500);
  expect(await undo.evaluate((el) => getComputedStyle(el).translate)).toBe('none');
});

test('the finished styles carry the words an iPhone knows', async ({ page, request }) => {
  await open(page);
  const sheets = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].map((l) => l.href),
  );
  const text = (await Promise.all(sheets.map(async (url) => (await request.get(url)).text()))).join('');
  expect(text).toContain('-webkit-user-select:none');
  expect(text).toContain('-webkit-touch-callout:none');
});
