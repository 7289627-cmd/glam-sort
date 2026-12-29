// Takes the App Store and Google Play pictures for app version 1.1 from the finished app build (dist-mobile):
//   npm run build:mobile && node scripts/capture-phone-store.mjs          everything
//   npm run build:mobile && node scripts/capture-phone-store.mjs ipad     only the sets whose name contains "ipad"
//   node scripts/capture-phone-store.mjs sheet                            only SHEET.jpg, the overview
// It taps like a player on a made-up save. What goes where is in releases/phone-1.1/STORE.md.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { openApp, play, tapNext } from './capture/phone.mjs';

const OUT = path.resolve('releases/phone-1.1');
// Sizes read on Apple's and Google's help pages on Dec 26, 2026. The insets are the notch and home bar.
const SETS = [
  { name: 'apple-iphone-1320x2868', platform: 'ios', size: [440, 956, 3], insets: [62, 34] },
  { name: 'apple-iphone-1179x2556', platform: 'ios', size: [393, 852, 3], insets: [59, 34] },
  { name: 'apple-ipad-2064x2752', platform: 'ios', size: [1032, 1376, 2], insets: [24, 20] },
  { name: 'google-phone-1080x1920', platform: 'android', size: [360, 640, 3], insets: [0, 0] },
  { name: 'google-tablet-7-1224x2176', platform: 'android', size: [612, 1088, 2], insets: [24, 0] },
  { name: 'google-tablet-10-1620x2880', platform: 'android', size: [900, 1600, 1.8], insets: [24, 0] },
];

async function halfPlayed(page) {
  await play(page, 8);
  await tapNext(page, 1, 2);
  await page.waitForTimeout(500);
}
async function openTab(page, tab) {
  await page.locator(`[data-cg-tab="${tab}"]`).tap();
  await page.waitForTimeout(700);
}

/** Four matches in a row, and the picture stands still once all points are counted. */
async function combo(page) {
  await play(page, 12);
  await page.evaluate(async () => {
    const score = globalThis.document.querySelector('[data-score]');
    while (score.textContent !== '600') await new Promise((next) => globalThis.requestAnimationFrame(next));
    globalThis.holdAt = globalThis.performance.now() + 120;
  });
  await page.waitForTimeout(500);
}

const SHOTS = {
  '1-stage': [10, halfPlayed],
  '2-combo': [9, combo],
  '3-boutique': [12, (page) => openTab(page, 'boutique')],
  '4-daily': [
    12,
    async (page) => {
      await openTab(page, 'daily');
      await halfPlayed(page);
    },
  ],
  '5-stages': [12, (page) => openTab(page, 'map')],
};

const save = (picture, file) => sharp(picture).jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toFile(file);

// Google's wide picture: the running board on its own backdrop, with the bars put away and the game's name made big.
const WIDE = { platform: 'android', size: [1024, 500, 2], insets: [0, 0] };
const WIDE_CSS = `
  .cg-topbar > *, .cg-dock, .fx-canvas { visibility: hidden !important; }
  .cg-topbar { background: none !important; border: 0 !important; box-shadow: none !important; }
  html[data-season] .cg-tabletop { background: none; }
  .cg-stage { translate: 158px 10px; scale: 0.94; }
  .cg-root .cg-mini-logo { visibility: visible !important; position: fixed; z-index: 9; left: 62px; top: 116px;
    width: 366px; max-width: none; height: auto; max-height: none; }`;
async function captureWide(browser) {
  const page = await openApp(browser, WIDE, 5);
  await page.addStyleTag({ content: WIDE_CSS });
  await page.waitForTimeout(500);
  const small = await sharp(await page.screenshot())
    .resize(1024, 500)
    .removeAlpha()
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(OUT, 'google-feature-1024x500.png'), small);
  await page.context().close();
}

async function captureSet(browser, set) {
  const dir = path.join(OUT, set.name);
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, [stage, act]] of Object.entries(SHOTS)) {
    const page = await openApp(browser, set, stage);
    await act(page);
    await save(await page.screenshot(), path.join(dir, `${name}.jpg`));
    await page.context().close();
  }
}

/** All pictures on one sheet, to look them over before an upload. */
async function captureSheet(browser) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  const inline = (file, width) =>
    sharp(path.join(OUT, file))
      .resize(width)
      .jpeg({ quality: 88 })
      .toBuffer()
      .then((bytes) => `<img src="data:image/jpeg;base64,${bytes.toString('base64')}" width="${width}">`);
  const rows = [`<h2>google-feature-1024x500</h2>${await inline('google-feature-1024x500.png', 1440)}`];
  for (const { name } of SETS) {
    const pictures = await Promise.all(Object.keys(SHOTS).map((shot) => inline(`${name}/${shot}.jpg`, 276)));
    rows.push(`<h2>${name}</h2><p>${pictures.join('')}</p>`);
  }
  await page.setContent(`<style>
    body { margin: 0; padding: 30px; background: #fff7f0; color: #a3164f; font: 26px 'Segoe UI', sans-serif; }
    h2 { margin: 40px 0 10px; font-size: 30px; } p { margin: 0; display: flex; gap: 15px; } img { display: block; }
  </style>${rows.join('')}`);
  await page.screenshot({ path: path.join(OUT, 'SHEET.jpg'), type: 'jpeg', quality: 88, fullPage: true });
}

const only = process.argv[2] ?? '';
const browser = await chromium.launch({ args: ['--mute-audio'] });
await Promise.all(SETS.filter((set) => set.name.includes(only)).map((set) => captureSet(browser, set)));
if ('google-feature'.includes(only)) await captureWide(browser);
await captureSheet(browser);
await browser.close();
