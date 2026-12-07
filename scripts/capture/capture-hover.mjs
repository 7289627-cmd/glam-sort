/**
 * Track 1: CrazyGames Silent Hover Preview Capturer
 * Produces BOTH mandatory formats:
 * - store-assets/hover-16x9.mp4 (1920x1080, 18.0s, 30fps, SILENT -an, frame 0 = exact cover-16x9.png)
 * - store-assets/hover-2x3.mp4  (1080x1620, 18.0s, 30fps, SILENT -an, frame 0 = exact cover-2x3.png)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { FFMPEG } from '../lib/ffmpeg.mjs';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'store-assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FPS = 30;
const DURATION_S = 18.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION_S);

async function startStaticServer() {
  const srv = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--outDir', 'dist-qa', '--port', '4178', '--strictPort', '--host', '127.0.0.1'],
    { cwd: ROOT, stdio: 'ignore', shell: process.platform === 'win32' }
  );
  // Wait for server
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:4178/');
      if (r.ok) return srv;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server failed to start');
}

async function captureHoverVariant(browser, { width, height, coverPath, outPath, isPortrait }) {
  const coverPng = await sharp(coverPath).resize(width, height, { fit: 'cover' }).png().toBuffer();

  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4178/?qa=1&capture=1&freeze=1&case=c01&mode=rookie');
  await page.waitForFunction(() => Boolean(window.__QA__?.ready?.()));
  // Keep hover preview super clean and text-free (CrazyGames silent hover rule)
  await page.evaluate(() => window.__QA__.hideHudForVideo(true));

  const targets = await page.evaluate(() => window.__QA__.targets());
  const byId = (id) => targets.find((t) => t.id === id);

  const ff = spawn(
    FFMPEG,
    [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-an', // STRICTLY ZERO AUDIO STREAMS for CrazyGames hover preview!
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      outPath,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let ffErr = '';
  ff.stderr.on('data', (d) => (ffErr += d.toString()));

  const writeFrame = (buf) =>
    new Promise((resolve, reject) => {
      if (!ff.stdin.write(buf)) ff.stdin.once('drain', resolve);
      else resolve();
    });

  // 0.0 - 0.8s (24 frames): Pixel-exact static cover opening frame!
  const coverFrames = Math.round(0.8 * FPS);
  for (let i = 0; i < coverFrames; i++) {
    await writeFrame(coverPng);
  }

  const baseZoom = isPortrait ? 0.68 : 0.62;
  let tappedClue1 = false;
  let tappedGag = false;
  let tappedClue2 = false;
  let tappedClue3 = false;
  let uvOn = false;
  let tappedUv = false;
  let stampShown = false;

  for (let f = coverFrames; f < TOTAL_FRAMES; f++) {
    const t = f / FPS;

    if (t < 3.4) {
      // Smooth 2.5D parallax diorama glide & zoom-in
      const u = (t - 0.8) / 2.6;
      const cx = 1480 + Math.sin(u * Math.PI) * 180;
      const cy = 920 + Math.cos(u * Math.PI) * 60;
      await page.evaluate(
        ({ cx, cy, z, tx }) => {
          window.__QA__.setCamera(cx, cy, z);
          window.__QA__.setTilt(tx, Math.sin(tx * 2) * 0.25);
          window.__QA__.advance(1000 / 30);
        },
        { cx, cy, z: baseZoom * (1 + u * 0.28), tx: Math.sin(u * Math.PI * 2) * 0.7 }
      );
    } else if (t < 6.2) {
      // Nosy Lens sweeps to DJ Scratch Cat Wild Gag + taps it!
      const u = (t - 3.4) / 2.8;
      const gag = byId('c1_g_1');
      await page.evaluate(
        ({ wx, wy, z, u }) => {
          window.__QA__.setCamera(wx - 120 * (1 - u), wy + 40, z);
          const pt = window.__QA__.toScreen(wx, wy, 0.52);
          window.__QA__.setPointer(pt.x - 140 * (1 - u), pt.y, false);
          window.__QA__.setLoupe(u < 0.55);
          window.__QA__.advance(1000 / 30);
        },
        { wx: gag.world.x, wy: gag.world.y, z: baseZoom * 1.38, u }
      );
      if (u > 0.62 && !tappedGag) {
        tappedGag = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.52);
          window.__QA__.setPointer(pt.x, pt.y, true);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: gag.world.x, wy: gag.world.y });
      }
    } else if (t < 10.6) {
      // Rapid 3-clue chain: Collar Clasp -> Grabber Claw -> Kale Smoothie!
      const localT = t - 6.2;
      const seq = [
        { id: 'c1_k_01', at: 0.5, flag: 'c1' },
        { id: 'c1_k_07', at: 1.9, flag: 'c2' },
        { id: 'c1_k_10', at: 3.3, flag: 'c3' },
      ];
      const active = localT < 1.5 ? seq[0] : localT < 2.9 ? seq[1] : seq[2];
      const item = byId(active.id);
      await page.evaluate(
        ({ wx, wy, z }) => {
          window.__QA__.setLoupe(false);
          window.__QA__.setCamera(wx, wy, z);
          const pt = window.__QA__.toScreen(wx, wy, 0.78);
          window.__QA__.setPointer(pt.x, pt.y, false);
          window.__QA__.advance(1000 / 30);
        },
        { wx: item.world.x, wy: item.world.y, z: baseZoom * 1.45 }
      );
      if (localT >= 0.7 && !tappedClue1) {
        tappedClue1 = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.76);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: byId('c1_k_01').world.x, wy: byId('c1_k_01').world.y });
      }
      if (localT >= 2.1 && !tappedClue2) {
        tappedClue2 = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.8);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: byId('c1_k_07').world.x, wy: byId('c1_k_07').world.y });
      }
      if (localT >= 3.5 && !tappedClue3) {
        tappedClue3 = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.86);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: byId('c1_k_10').world.x, wy: byId('c1_k_10').world.y });
      }
    } else if (t < 14.4) {
      // Disco Truth Lamp UV Reveal: glowing neon handprint & glitter footprints!
      const u = (t - 10.6) / 3.8;
      const uv1 = byId('c1_k_06');
      const uv2 = byId('c1_k_09');
      const wx = uv1.world.x + (uv2.world.x - uv1.world.x) * Math.min(1, u * 1.15);
      const wy = uv1.world.y + (uv2.world.y - uv1.world.y) * Math.min(1, u * 1.15);
      if (!uvOn) {
        uvOn = true;
        await page.evaluate(() => window.__QA__.setUv(true));
      }
      await page.evaluate(
        ({ wx, wy, z }) => {
          window.__QA__.setCamera(wx, wy, z);
          const pt = window.__QA__.toScreen(wx, wy, 0.72);
          window.__QA__.setPointer(pt.x, pt.y, false);
          window.__QA__.advance(1000 / 30);
        },
        { wx, wy, z: baseZoom * 1.25 }
      );
      if (u > 0.35 && !tappedUv) {
        tappedUv = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.7);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: uv1.world.x, wy: uv1.world.y });
      }
    } else {
      // Dramatic Collar Zoom onto Chip Wexley + ★★★ Star Burst (zero added promo text!)
      const chip = byId('c1_s_c');
      await page.evaluate(
        ({ wx, wy, z }) => {
          window.__QA__.setUv(false);
          window.__QA__.setCamera(wx, wy, z);
          const pt = window.__QA__.toScreen(wx, wy, 0.72);
          window.__QA__.setPointer(pt.x, pt.y, false);
          window.__QA__.advance(1000 / 30);
        },
        { wx: chip.world.x, wy: chip.world.y, z: baseZoom * 1.55 }
      );
      if (t >= 16.0 && !stampShown) {
        stampShown = true;
        await page.evaluate(() => window.__QA__.triggerVisualStamp('stars'));
      }
    }

    const shot = await page.screenshot({ type: 'png' });
    await writeFrame(shot);
  }

  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))));
  });
  await ctx.close();
  console.log(`[capture:hover] Wrote ${path.basename(outPath)} (${(fs.statSync(outPath).size / 1024 / 1024).toFixed(2)} MB)`);
}

const srv = await startStaticServer();
const browser = await chromium.launch({ headless: true });
try {
  await captureHoverVariant(browser, {
    width: 1920,
    height: 1080,
    coverPath: path.join(OUT_DIR, 'cover-16x9.png'),
    outPath: path.join(OUT_DIR, 'hover-16x9.mp4'),
    isPortrait: false,
  });
  await captureHoverVariant(browser, {
    width: 1080,
    height: 1620,
    coverPath: path.join(OUT_DIR, 'cover-2x3.png'),
    outPath: path.join(OUT_DIR, 'hover-2x3.mp4'),
    isPortrait: true,
  });
} finally {
  await browser.close();
  srv.kill();
}
