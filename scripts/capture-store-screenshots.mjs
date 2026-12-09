import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const URL = 'http://localhost:4174/';
const APPLE_DIR = path.resolve('releases/store-art/apple-screenshots');
const PLAY_DIR = path.resolve('releases/store-art/google-play-screenshots');
fs.mkdirSync(APPLE_DIR, { recursive: true });
fs.mkdirSync(PLAY_DIR, { recursive: true });

async function readVisible(page) {
  const btns = page.locator('.item-btn:not([hidden])');
  const count = await btns.count();
  const byKind = new Map();
  for (let i = 0; i < count; i += 1) {
    const b = btns.nth(i);
    const kind = (await b.getAttribute('aria-label')) ?? '';
    const id = await b.getAttribute('data-cell');
    if (kind === '' || id === null) continue;
    const list = byKind.get(kind) ?? [];
    list.push(id);
    byKind.set(kind, list);
  }
  return byKind;
}

async function tapIds(page, ids) {
  for (const id of ids) {
    await page.locator(`[data-cell="${id}"]`).dispatchEvent('pointerdown', { isPrimary: true, button: 0 });
    await page.waitForTimeout(160);
  }
}

async function reachWave2(page) {
  for (let step = 0; step < 12; step += 1) {
    if ((await page.locator('.cabinet.grid-4').count()) > 0) return;
    const byKind = await readVisible(page);
    let picked = null;
    for (const [, ids] of byKind) {
      if (ids.length >= 3) {
        picked = ids.slice(0, 3);
        break;
      }
    }
    if (picked) await tapIds(page, picked);
    else await page.locator('[data-act="booster"][data-arg="magnet"]').click();
    await page.waitForTimeout(180);
  }
}

function nextDistinctCell(byKind, seen) {
  for (const [k, ids] of byKind) {
    if (!seen.has(k) && ids[0] !== undefined) {
      seen.add(k);
      return ids[0];
    }
  }
  return byKind.values().next().value?.[0] ?? null;
}

async function fillTrayForRevive(page) {
  const seen = new Set();
  for (let attempt = 0; attempt < 18; attempt += 1) {
    if ((await page.locator('.pill-tag.warn').count()) > 0) return;
    const target = nextDistinctCell(await readVisible(page), seen);
    if (target === null) return;
    await tapIds(page, [target]);
  }
}

async function captureSet(dir, width, height, scale) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
  const page = await context.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(dir, '01-start.png') });

  await page.locator('[data-act="play"]').click();
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.join(dir, '02-warmup.png') });

  await reachWave2(page);
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(dir, '03-endless-4x4.png') });

  await page.locator('[data-act="pause"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(dir, '04-palettes.png') });
  await page.locator('[data-act="resume"]').click();
  await page.waitForTimeout(220);

  await fillTrayForRevive(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(dir, '05-revive.png') });

  await context.close();
  await browser.close();
  console.warn(`[shots] Wrote 5 screenshots (${width * scale}x${height * scale}) to ${dir}`);
}

await captureSet(APPLE_DIR, 430, 932, 3); // Exact 1290x2796 Apple 6.7"/6.9" Retina PNGs!
await captureSet(PLAY_DIR, 360, 640, 3); // Exact 1080x1920 Google Play 9:16 PNGs!
