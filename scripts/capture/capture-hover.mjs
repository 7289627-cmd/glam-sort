import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { runFfmpeg } from '../lib/ffmpeg.mjs';
import { startStatic } from './serve.mjs';

const TMP = 'store-assets/.tmp-hover';
const OUT = 'store-assets';
const VERIFY = path.join(OUT, 'verify');
fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(VERIFY, { recursive: true });

async function sweepMouse(page, pts, stepMs) {
  for (const [x, y] of pts) {
    await page.mouse.move(x, y, { steps: 14 });
    await page.waitForTimeout(stepMs);
  }
}

async function clearHuntTargets(page, lensKind) {
  const targets = await page.evaluate(() => {
    const s = globalThis.__QA__?.state();
    return s?.screen.kind === 'run' && s.screen.run.play.kind === 'hunt' ? s.screen.run.play.hunt.targets : [];
  });
  for (const id of targets) {
    const pt = await page.evaluate((z) => globalThis.__QA__?.zoneAt(z), id);
    if (!pt) continue;
    await page.evaluate(
      ([l, x, y]) => {
        const qa = globalThis.__QA__;
        const at = { x: x / 1920, y: y / 1080 };
        qa?.dispatch({ type: 'hunt', a: { kind: 'lens', lens: { kind: l, at } } });
        qa?.dispatch({ type: 'hunt', a: { kind: 'tap', tap: { at, shift: { x: 0, y: 0 }, slop: 0.04, lensR: 0.2 } } });
      },
      [lensKind, pt.x, pt.y],
    );
  }
}

async function solveLabFast(page) {
  for (let step = 0; step < 3; step += 1) {
    await page.evaluate(() => {
      const qa = globalThis.__QA__;
      const s = qa?.state();
      if (!qa || s?.screen.kind !== 'run' || s.screen.run.play.kind !== 'lab') return;
      const v = s.screen.run.play.lab.grid.findIndex((t) => t?.kind === 'gem' && t.gem === 'vial');
      if (v < 0) return;
      const p = v % 7 < 6 ? v + 1 : v - 1;
      qa.dispatch({ type: 'lab', a: { kind: 'arm', skill: 'uv' } });
      qa.dispatch({ type: 'lab', a: { kind: 'aim', cell: p } });
      qa.dispatch({ type: 'lab', a: { kind: 'swap', a: p, b: v } });
    });
    await page.waitForTimeout(650);
  }
  await page.evaluate(() => {
    const qa = globalThis.__QA__;
    for (let i = 0; i < 49; i += 1) {
      const s = qa?.state();
      if (s?.screen.kind !== 'run' || s.screen.run.play.kind !== 'lab') break;
      if (i % 7 < 6) qa.dispatch({ type: 'lab', a: { kind: 'swap', a: i, b: i + 1 } });
      if (i + 7 < 49) qa.dispatch({ type: 'lab', a: { kind: 'swap', a: i, b: i + 7 } });
    }
  });
}

async function solveTumblerFast(page) {
  for (let k = 0; k < 200; k += 1) {
    const done = await page.evaluate(() => {
      const qa = globalThis.__QA__;
      const s = qa?.state();
      if (!qa || s?.screen.kind !== 'run' || s.screen.run.play.kind !== 'examine') return true;
      const m = s.screen.run.play.mini;
      if (m.game !== 'tumbler') return true;
      const norm = ((m.deg[m.ring] % 360) + 360) % 360;
      if (Math.min(norm, 360 - norm) <= 10) qa.dispatch({ type: 'mini', a: { kind: 'stop' } });
      return false;
    });
    if (done) return;
    await page.waitForTimeout(20);
  }
}

async function playShowcase(page) {
  await page.goto('http://127.0.0.1:4188/?qa=1');
  await page.waitForTimeout(250);
  await page.locator('[data-act="startCase"][data-arg="manor"]').first().click();
  await page.waitForTimeout(1050);
  await page.locator('[data-act="coldNext"]').click();
  await page.waitForTimeout(900);
  await page.locator('[data-act="coldSkip"]').click();
  await page.waitForTimeout(350);
  await sweepMouse(
    page,
    [
      [420, 420],
      [1180, 520],
    ],
    110,
  );
  await page.locator('[data-act="skill"][data-arg="loupe"]').click();
  await sweepMouse(
    page,
    [
      [860, 600],
      [1160, 640],
    ],
    180,
  );
  await page.locator('[data-act="skill"][data-arg="loupe"]').click();
  const cup = await page.evaluate(() => globalThis.__QA__?.zoneAt('cocoa-cup'));
  if (cup) await page.mouse.click(cup.x, cup.y);
  await page.waitForTimeout(600);
}

async function playMidAndClimax(page) {
  await clearHuntTargets(page, 'loupe');
  await page.evaluate(() =>
    globalThis.__QA__?.dispatch({
      type: 'mini',
      a: { kind: 'brush', cells: Array.from({ length: 160 }, (_, i) => i) },
    }),
  );
  await page.waitForTimeout(750);
  await solveLabFast(page);
  await page.waitForTimeout(300);
  const uvBtn = page.locator('[data-act="skill"][data-arg="uv"]');
  if (await uvBtn.isVisible()) {
    await uvBtn.click();
    await sweepMouse(
      page,
      [
        [740, 740],
        [1160, 420],
      ],
      320,
    );
  }
  await clearHuntTargets(page, 'uv');
  await solveTumblerFast(page);
  await page.waitForTimeout(850);
  if (await page.locator('[data-act="focusAccuse"][data-arg="3"]').isVisible()) {
    await page.locator('[data-act="focusAccuse"][data-arg="3"]').click();
    await page.waitForTimeout(450);
    await page.locator('[data-act="confirmAccuse"][data-arg="3"]').click();
    await page.waitForTimeout(1600);
  }
}

async function recordLive() {
  const srv = await startStatic('dist-qa', 4188);
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: TMP, size: { width: 1920, height: 1080 } },
  });
  const page = await ctx.newPage();
  await playShowcase(page);
  await playMidAndClimax(page);
  const webm = await page.video()?.path();
  await ctx.close();
  await browser.close();
  srv.close();
  if (!webm) throw new Error('Failed to record hover webm');
  return webm;
}

function assembleMp4(webm, cover, outFile, vf) {
  runFfmpeg([
    '-y',
    '-loop',
    '1',
    '-t',
    '0.35',
    '-i',
    cover,
    '-i',
    webm,
    '-filter_complex',
    `[0:v]${vf.cover},fps=30,setpts=PTS-STARTPTS[c];[1:v]trim=start=0.55:duration=17.65,${vf.game},fps=30,setpts=PTS-STARTPTS[g];[c][g]concat=n=2:v=1:a=0,format=yuv420p[v]`,
    '-map',
    '[v]',
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '22',
    '-movflags',
    '+faststart',
    '-t',
    '18.0',
    outFile,
  ]);
  process.stdout.write(`[hover] Wrote ${outFile}\n`);
}

const rawWebm = await recordLive();
const rawCopy = path.join(TMP, 'live-master.webm');
fs.copyFileSync(rawWebm, rawCopy);
assembleMp4(rawCopy, path.join(OUT, 'cover-16x9.png'), path.join(OUT, 'hover-16x9.mp4'), {
  cover: 'scale=1920:1080',
  game: 'scale=1920:1080',
});
assembleMp4(rawCopy, path.join(OUT, 'cover-2x3.png'), path.join(OUT, 'hover-2x3.mp4'), {
  cover: 'scale=1080:1620',
  game: 'crop=720:1080:600:0,scale=1080:1620',
});
for (const t of [1, 5, 9, 13, 17]) {
  runFfmpeg([
    '-y',
    '-ss',
    String(t),
    '-i',
    path.join(OUT, 'hover-16x9.mp4'),
    '-frames:v',
    '1',
    path.join(VERIFY, `hover-t${t}.png`),
  ]);
}
