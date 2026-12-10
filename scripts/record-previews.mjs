import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const URL = 'http://localhost:4174/';
const OUT_DIR = path.resolve('releases/store-art');
const TMP_DIR = path.resolve('qa-artifacts/video-tmp');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

async function readPlayableTiles(page) {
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

function bestFromMap(byKind) {
  for (const [, ids] of byKind) if (ids.length >= 3) return ids.slice(0, 3);
  for (const [, ids] of byKind) if (ids.length >= 2) return ids.slice(0, 2);
  const first = byKind.values().next().value;
  return first ? [first[0]] : [];
}

async function pickBestIds(page) {
  const byKind = await readPlayableTiles(page);
  const trayImgs = page.locator('.tray-slot.filled img');
  const tc = await trayImgs.count();
  for (let i = 0; i < tc; i += 1) {
    const alt = (await trayImgs.nth(i).getAttribute('alt')) ?? '';
    const ids = byKind.get(alt);
    if (ids && ids.length >= 1) return ids.slice(0, 3);
  }
  return bestFromMap(byKind);
}

async function tapTileIds(page, ids, start) {
  let taps = 0;
  for (const id of ids) {
    if (Date.now() - start >= 14200) break;
    const loc = page.locator(`[data-tile="${id}"]`);
    if ((await loc.count()) === 0) continue;
    await loc.dispatchEvent('pointerdown', { isPrimary: true, button: 0 });
    taps += 1;
    await page.waitForTimeout(235);
  }
  return taps;
}

async function playDemoLoop(page) {
  const start = Date.now();
  let moves = 0;
  let usedMagnet = false;
  while (Date.now() - start < 14200) {
    const hasMystery = (await page.locator('.tile-card.mystery').count()) > 0;
    if (hasMystery && !usedMagnet && moves > 12) {
      usedMagnet = true;
      await page.locator('[data-act="booster"][data-arg="magnet"]').dispatchEvent('click');
      await page.waitForTimeout(520);
      continue;
    }
    const ids = await pickBestIds(page);
    if (ids.length === 0) {
      await page.locator('[data-act="booster"][data-arg="magnet"]').dispatchEvent('click');
      await page.waitForTimeout(380);
      continue;
    }
    moves += await tapTileIds(page, ids, start);
    await page.waitForTimeout(280);
  }
}

function stitchVideo(rawWebm, coverPath, outMp4, size) {
  const [w, h] = size;
  const filter = `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},fps=30,format=yuv420p[c];[1:v]trim=start=0.55:duration=14.6,setpts=PTS-STARTPTS,scale=${w}:${h},fps=30,format=yuv420p[g];[c][g]xfade=transition=fade:duration=0.4:offset=0.85[v]`;
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-loop',
      '1',
      '-t',
      '1.25',
      '-i',
      coverPath,
      '-i',
      rawWebm,
      '-filter_complex',
      filter,
      '-map',
      '[v]',
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '18',
      '-preset',
      'medium',
      '-movflags',
      '+faststart',
      outMp4,
    ],
    { stdio: 'inherit' },
  );
}

async function recordVariant(name, width, height, coverPath) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width, height },
    recordVideo: { dir: TMP_DIR, size: { width, height } },
  });
  const page = await context.newPage();
  await page.addStyleTag({ content: '* { cursor: none !important; }' });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(450);
  const playBtn = page.locator('[data-act="play"]');
  if ((await playBtn.count()) > 0) {
    await playBtn.dispatchEvent('click');
    await page.waitForTimeout(550);
  }
  await playDemoLoop(page);
  const video = page.video();
  await context.close();
  await browser.close();
  if (!video) throw new Error(`No video captured for ${name}`);
  const outMp4 = path.join(OUT_DIR, `crazygames-preview-${name}-${width}x${height}.mp4`);
  stitchVideo(await video.path(), coverPath, outMp4, [width, height]);
  const mb = (fs.statSync(outMp4).size / (1024 * 1024)).toFixed(2);
  console.warn(`[preview] Wrote ${outMp4} (${mb} MB)`);
}

await recordVariant('landscape', 1920, 1080, path.join(OUT_DIR, 'crazygames-landscape-1920x1080.png'));
await recordVariant('portrait', 720, 1080, path.join(OUT_DIR, 'crazygames-portrait-800x1200.png'));
fs.rmSync(TMP_DIR, { recursive: true, force: true });
