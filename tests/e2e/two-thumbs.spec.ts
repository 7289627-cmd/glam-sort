import { expect, test } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';
import { fillTray, middle, openGame, state } from './finger';
import type { Spot } from './finger';

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

/** The strictest reading of the iPhone rule: sound wakes only in the touchend of a finger that lifts. Where the pointerup
 * of a taken tile goes differs between browsers. The body shows whether the sound is awake. */
const iphoneSound = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const awake = (): string => document.body.dataset['sound'] ?? 'suspended';
    Object.defineProperty(AudioContext.prototype, 'state', { get: awake });
    AudioContext.prototype.resume = () => {
      const now: unknown = Reflect.get(window, 'event');
      if (now instanceof Event && now.type === 'touchend') document.body.dataset['sound'] = 'running';
      return Promise.resolve();
    };
  });

test('sound wakes with the first tile taken, and again after a phone call', async ({ page }) => {
  await iphoneSound(page);
  const { tap } = await openGame(page);
  const guide = await middle(page, '.cg-tile.guide');
  await tap(guide.x, guide.y);
  expect((await state(page)).tray).toHaveLength(1);
  await expect(page.locator('body')).toHaveAttribute('data-sound', 'running');
  await page.evaluate(() => (document.body.dataset['sound'] = 'interrupted'));
  const next = await middle(page, '.cg-tile.guide');
  await tap(next.x, next.y);
  expect((await state(page)).tray).toHaveLength(2);
  await expect(page.locator('body')).toHaveAttribute('data-sound', 'running');
});

/** Lands or lifts these fingers. The others stay where they are. */
async function hands(
  page: Page,
): Promise<(type: 'touchStart' | 'touchEnd', fingers: readonly Spot[]) => Promise<void>> {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  return async (type, fingers) => {
    const touchPoints = fingers.map(({ x, y }) => ({ x, y, id: Math.round(x * 1000 + y) }));
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
}
const openSpots = async (page: Page, wanted: number): Promise<readonly Spot[]> => {
  const boxes = await page.locator('.cg-tile.playable:enabled').evaluateAll((all) =>
    all.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }),
  );
  return boxes.slice(0, wanted);
};

test('two thumbs take a tile each, also while another finger rests on the edge', async ({ page }) => {
  await openGame(page, { unlockedStage: 15 });
  const start = (await state(page)).tiles.length;
  const [a, b, c, d] = await openSpots(page, 4);
  if (!a || !b || !c || !d) throw Error('Too few open tiles');
  const touch = await hands(page);
  await touch('touchStart', [a]);
  await touch('touchStart', [b]);
  await touch('touchEnd', [a, b]);
  expect((await state(page)).tiles).toHaveLength(start - 2);
  const edge = { x: 3, y: 400 };
  await touch('touchStart', [edge]);
  for (const at of [c, d]) {
    await touch('touchStart', [at]);
    await touch('touchEnd', [at]);
  }
  await touch('touchEnd', [edge]);
  expect((await state(page)).tiles).toHaveLength(start - 4);
});

test('the second thumb can fill the tray, and lifting both presses nothing on the card', async ({ page }) => {
  await openGame(page);
  const [uid] = await fillTray(page, 6);
  const at = await middle(page, `[data-tile="${uid ?? 0}"]`);
  const touch = await hands(page);
  const edge = { x: 195, y: 420 };
  await touch('touchStart', [edge]);
  await touch('touchStart', [at]);
  await touch('touchEnd', [at]);
  await touch('touchEnd', [edge]);
  await page.waitForTimeout(600);
  expect(await state(page)).toMatchObject({ modal: { kind: 'revive' }, revivesLeft: 1, tray: { length: 7 } });
});

test('a tap on the very edge takes the tile that is seen there', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { tap } = await openGame(page, { unlockedStage: 11 });
  // Places where the picture of an open tile reaches over the plain box of another one.
  const edges = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll<HTMLElement>('[data-tile]')];
    const level = (el: Element): number => Number(getComputedStyle(el).zIndex);
    const boxes = tiles.map((el) => ({ el, r: el.getBoundingClientRect(), z: level(el) })).sort((a, b) => b.z - a.z);
    const found = new Map<string, { uid: number; x: number; y: number }>();
    for (const { r } of boxes) {
      for (const [x, y] of [0.2, 0.5, 0.8].flatMap((k) => [
        [r.left - 1, r.top + r.height * k] as const,
        [r.left + r.width * k, r.top - 1] as const,
      ])) {
        const seen = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-tile]:enabled')?.dataset['tile'];
        const box = boxes.find((t) => x >= t.r.left && x <= t.r.right && y >= t.r.top && y <= t.r.bottom);
        if (seen !== undefined && box && box.el.dataset['tile'] !== seen) found.set(seen, { uid: Number(seen), x, y });
      }
    }
    return [...found.values()];
  });
  expect(edges.length).toBeGreaterThan(0);
  const [first] = edges;
  if (!first) return;
  await tap(first.x, first.y);
  const { tray, tiles } = await state(page);
  expect(tray).toHaveLength(1);
  expect(tiles.map((t) => t.uid)).not.toContain(first.uid);
});

test('a wide fingertip on a covered tile never takes the open tile beside it', async ({ page }) => {
  await openGame(page, { unlockedStage: 11 });
  // Seen parts of covered tiles that keep clear of every open one, but lie within a fingertip of it.
  const spots = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll<HTMLButtonElement>('[data-tile]')];
    const all = tiles.map((el) => ({ el, r: el.getBoundingClientRect(), z: Number(getComputedStyle(el).zIndex) }));
    const gap = (r: DOMRect, x: number, y: number): number =>
      Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
    const grid = steps.flatMap((i) => steps.map((j) => [i, j] as const));
    return all.flatMap(({ el, r, z }) => {
      if (!el.disabled) return [];
      const others = all.filter((t) => t.el !== el && (!t.el.disabled || t.z > z));
      const near: { x: number; y: number }[] = [];
      for (const [i, j] of grid) {
        const at = { x: r.left + r.width * i, y: r.top + r.height * j };
        const far = Math.min(...others.map((t) => gap(t.r, at.x, at.y)));
        if (far >= 3 && far <= 10) near.push(at);
      }
      return near.slice(0, 2);
    });
  });
  expect(spots.length).toBeGreaterThan(5);
  const start = (await state(page)).tiles.length;
  const cdp: CDPSession = await page.context().newCDPSession(page);
  for (const { x, y } of spots) {
    const touchPoints = [{ x, y, radiusX: 12, radiusY: 12 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  expect((await state(page)).tiles).toHaveLength(start);
});
