// Takes the store and itch.io screenshots from the finished builds, headless, with a save made up for the pictures:
//   npm run build:mobile && npm run build:itch && node scripts/capture-store-screenshots.mjs
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { startStatic } from './capture/serve.mjs';

const APPS = path.resolve('releases/store-art/phone-1.1');
const ITCH = path.resolve('releases/itch');
const PORT = 4197;
// Sizes the stores took for version 1.0. The insets are the notch and home bar of such a phone.
const SETS = [
  { build: 'dist-mobile', dir: path.join(APPS, 'iphone-1179x2556'), size: [393, 852, 3], insets: [59, 34] },
  { build: 'dist-mobile', dir: path.join(APPS, 'ipad-2064x2752'), size: [1032, 1376, 2], insets: [24, 20] },
  { build: 'dist-mobile', dir: path.join(APPS, 'android-1080x1920'), size: [360, 640, 3], insets: [0, 0] },
  { build: 'dist-itch', dir: ITCH, size: [1280, 720, 1.5], insets: [0, 0] },
  { build: 'dist-itch', dir: ITCH, size: [390, 844, 2], insets: [0, 0], only: '6-phone' },
];
const saveAt = (stage) => ({
  v: 9,
  bestScore: 18420,
  unlockedStage: stage,
  stageStars: Object.fromEntries(Array.from({ length: stage - 1 }, (_, i) => [i + 1, i % 4 === 3 ? 2 : 3])),
  stars: 5,
  totalStarsEarned: 40,
  boutique: { chandelier: 2, espresso: 2, perfume: 1, handbag: 1, vanity: 2, crown: 1 },
  runs: 9,
});

async function open(ctx, stage) {
  const page = await ctx.newPage();
  await page.addInitScript(
    (save) => {
      globalThis.localStorage.clear();
      globalThis.localStorage.setItem('glam_sort_cg_save_v9', save);
    },
    JSON.stringify(saveAt(stage)),
  );
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.locator('.cg-tile').first().waitFor();
  await page.waitForTimeout(1200);
  return page;
}

/** Clears one match if one lies open, then takes a pair, as a player would. */
async function playALittle(page) {
  for (const size of [3, 2]) {
    const uids = await page.locator('.cg-tile:enabled').evaluateAll((els, n) => {
      const kinds = Map.groupBy(els, (el) => el.getAttribute('aria-label'));
      return ([...kinds.values()].find((list) => list.length >= n) ?? []).slice(0, n).map((el) => el.dataset.tile);
    }, size);
    for (const uid of uids) await page.locator(`[data-tile="${uid}"]`).dispatchEvent('pointerdown', { button: 0 });
    await page.waitForTimeout(900);
  }
}

const SHOTS = {
  '1-stage': [10, playALittle],
  '2-fountain': [14, playALittle],
  '3-boutique': [10, (page) => page.locator('[data-cg-tab="boutique"]').click()],
  '4-stages': [14, (page) => page.locator('[data-cg-tab="map"]').click()],
  '5-daily': [10, (page) => page.locator('[data-cg-tab="daily"]').click()],
  '6-phone': [10, playALittle],
};

async function capture(browser, set) {
  const [width, height, deviceScaleFactor] = set.size;
  const [top, bottom] = set.insets;
  const server = await startStatic(path.resolve(set.build), PORT);
  fs.mkdirSync(set.dir, { recursive: true });
  for (const [name, [stage, act]] of Object.entries(SHOTS)) {
    const wanted = set.only ? name === set.only : name !== '6-phone';
    if (!wanted) continue;
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor });
    const page = await open(ctx, stage);
    const cdp = await ctx.newCDPSession(page);
    const insets = { top, topMax: top, bottom, bottomMax: bottom, left: 0, leftMax: 0, right: 0, rightMax: 0 };
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
    await act(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(set.dir, `${name}.jpg`), type: 'jpeg', quality: 92 });
    await ctx.close();
  }
  await new Promise((resolve) => server.close(resolve));
}

const browser = await chromium.launch();
for (const set of SETS) await capture(browser, set);
await browser.close();
