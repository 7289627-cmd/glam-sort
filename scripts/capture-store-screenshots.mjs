import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const URL = 'http://localhost:4174/';
const APPLE_DIR = path.resolve('releases/store-art/apple-screenshots');
const PLAY_DIR = path.resolve('releases/store-art/google-play-screenshots');
fs.mkdirSync(APPLE_DIR, { recursive: true });
fs.mkdirSync(PLAY_DIR, { recursive: true });

async function readPlayable(page) {
  const btns = page.locator('.tile-card.playable:not(.iced):not(.mystery)');
  const count = await btns.count();
  const byKind = new Map();
  for (let i = 0; i < count; i += 1) {
    const b = btns.nth(i);
    const kind = (await b.getAttribute('aria-label')) ?? '';
    const uid = await b.getAttribute('data-tile');
    if (kind === '' || uid === null) continue;
    const list = byKind.get(kind) ?? [];
    list.push(uid);
    byKind.set(kind, list);
  }
  return byKind;
}

async function tapUids(page, uids) {
  for (const uid of uids) {
    const loc = page.locator(`[data-tile="${uid}"]`);
    if ((await loc.count()) === 0) continue;
    await loc.dispatchEvent('pointerdown', { isPrimary: true, button: 0 });
    await page.waitForTimeout(160);
  }
}

async function reachStage2(page) {
  for (let step = 0; step < 14; step += 1) {
    if ((await page.locator('.tile-card.mystery').count()) > 0) return;
    const byKind = await readPlayable(page);
    let picked = null;
    for (const [, uids] of byKind) {
      if (uids.length >= 3) {
        picked = uids.slice(0, 3);
        break;
      }
    }
    if (picked) await tapUids(page, picked);
    else await page.locator('[data-act="booster"][data-arg="magnet"]').click();
    await page.waitForTimeout(180);
  }
}

async function readTrayCounts(page) {
  const imgs = page.locator('.tray-slot.filled img');
  const n = await imgs.count();
  const counts = new Map();
  for (let i = 0; i < n; i += 1) {
    const alt = (await imgs.nth(i).getAttribute('alt')) ?? '';
    counts.set(alt, (counts.get(alt) ?? 0) + 1);
  }
  return counts;
}

function nextSafeTile(byKind, counts) {
  for (const [k, uids] of byKind) {
    if ((counts.get(k) ?? 0) < 2 && uids[0] !== undefined) return uids[0];
  }
  return byKind.values().next().value?.[0] ?? null;
}

async function fillTrayForRevive(page) {
  for (let attempt = 0; attempt < 18; attempt += 1) {
    if ((await page.locator('.pill-tag.warn').count()) > 0) return;
    const target = nextSafeTile(await readPlayable(page), await readTrayCounts(page));
    if (target === null) return;
    await tapUids(page, [target]);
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
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(dir, '02-warmup.png') });

  await reachStage2(page);
  await page.waitForTimeout(750);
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

await captureSet(APPLE_DIR, 393, 852, 3); // Exact 1179x2556 Apple iPhone 6.5"/6.7" Retina PNGs!
await captureSet(PLAY_DIR, 360, 640, 3); // Exact 1080x1920 Google Play 9:16 PNGs!
