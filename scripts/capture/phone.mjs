import path from 'node:path';
import { openPhone } from '../../tests/e2e/phone-bridge.ts';

const APP = path.resolve('dist-mobile');
const HOST = 'http://localhost';
const DAY = 86_400_000;
// The first nine things the shop offers, and what they cost: all six pieces for 12, then 4 + 4 + 5.
const BOUTIQUE = { chandelier: 2, espresso: 2, perfume: 2, handbag: 1, vanity: 1, crown: 1 };
const SPENT = 25;

/** A save a player can really have: stars from the stages before, plus two dailies at 5 stars each. */
function saveAt(stage) {
  const stageStars = Object.fromEntries(Array.from({ length: stage - 1 }, (_, i) => [i + 1, i % 4 === 3 ? 2 : 3]));
  const earned = Object.values(stageStars).reduce((sum, n) => sum + n, 10);
  const bought = earned >= SPENT;
  return {
    v: 9,
    bestScore: 18420,
    unlockedStage: stage,
    stageStars,
    stars: bought ? earned - SPENT : earned,
    totalStarsEarned: earned,
    boutique: bought ? BOUTIQUE : {},
    dailyDoneDay: new Date(Date.now() - DAY).toISOString().slice(0, 10),
    dailyStreak: 2,
    runs: stage,
  };
}

/** Lets a picture wait for a moment: from `holdAt` on, no new frame is drawn. */
function holdable() {
  const real = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.holdAt = Infinity;
  const next = (draw) => real((t) => (globalThis.performance.now() < globalThis.holdAt ? draw(t) : next(draw)));
  globalThis.requestAnimationFrame = next;
}

/** Keeps the little stars of `spawnShelfGlint` off the tiles: in a still picture one of them looks like a hole. */
function noTileStars() {
  const { prototype } = globalThis.Document;
  const find = prototype.querySelectorAll;
  globalThis.starsAsked = 0;
  prototype.querySelectorAll = function query(selector) {
    const stars = selector.includes('.cg-tile.playable:not(.iced) img');
    if (stars) globalThis.starsAsked += 1;
    return find.call(this, stars ? 'no-tile-stars' : selector);
  };
}

/** Opens the finished app build as a phone would, with AdMob answered by the pretend phone from the tests. */
export async function openApp(browser, { size: [width, height, scale], insets: [top, bottom], platform }, stage) {
  const ctx = await browser.newContext({
    baseURL: HOST,
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: true,
    isMobile: true,
  });
  await ctx.route('**/*', (route) => {
    const rel = new URL(route.request().url()).pathname.replace(/^\/phone\//, '');
    return route.fulfill({ path: path.join(APP, rel) });
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const insets = { top, topMax: top, bottom, bottomMax: bottom, left: 0, leftMax: 0, right: 0, rightMax: 0 };
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
  await page.addInitScript(holdable);
  await page.addInitScript(noTileStars);
  await page.addInitScript(
    (save) => globalThis.localStorage.setItem('glam_sort_cg_save_v9', save),
    JSON.stringify(saveAt(stage)),
  );
  await openPhone(page, { platform, consent: 'fine' });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(900);
  if (!(await page.evaluate(() => globalThis.starsAsked))) throw new Error('spawnShelfGlint changed: see noTileStars');
  return page;
}

/** Boards are dealt so that tapping the tiles in the order of their numbers clears them, three of a kind at a time. */
export async function play(page, taps = Infinity) {
  const all = await page.locator('.cg-tile').evaluateAll((els) => els.map((el) => Number(el.dataset.tile)));
  const order = all.sort((a, b) => a - b).slice(0, taps);
  for (const uid of order) {
    await page.locator(`[data-tile="${uid}"]:enabled`).tap({ timeout: 5000 });
    await page.waitForTimeout(220);
  }
}

/** Takes `count` more tiles in that order but leaves out the first `skip`, so an unfinished set waits in the tray. */
export async function tapNext(page, skip, count) {
  const open = await page.locator('.cg-tile:enabled').evaluateAll((els) => els.map((el) => Number(el.dataset.tile)));
  for (const uid of open.sort((a, b) => a - b).slice(skip, skip + count)) {
    await page.locator(`[data-tile="${uid}"]`).tap();
    await page.waitForTimeout(220);
  }
}
