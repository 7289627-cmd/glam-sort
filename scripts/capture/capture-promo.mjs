/**
 * Track 2: Viral 9:16 Social Promo (TikTok / YouTube Shorts / Reels) WITH Generated Surprised Face + Synced Game Audio!
 * Captures 100% REAL Case 5 (Royal Wedding Cake Kaboom) in-game wacky scenarios:
 *   0.0-2.4s: Frosted wedding crater overview -> Deadpan skeptical reaction
 *   2.4-6.0s: Zoom to Frosted Royal Guard & Corgi -> tap burp! -> Wide-eyed pointing reaction
 *   6.0-9.6s: Pan to Underwater String Quartet -> tap splash! -> Laughing disbelief reaction
 *   9.6-12.6s: Pan to Swan courting Baroness's hat -> tap honk! -> Laughing disbelief
 *  12.6-16.2s: Flip ON Disco Truth Lamp (UV) -> Crouching human shadow behind altar! -> JAW-DROPPED MIND-BLOWN SHOCK!
 *  16.2-18.0s: BUSTED! stamp slam + End Card!
 *
 * Optional: pass `--face path/to/webcam.mp4` to swap the generated surprised face with a real camera clip.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { FFMPEG } from '../lib/ffmpeg.mjs';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'store-assets');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'busted-promo-'));
fs.mkdirSync(OUT_DIR, { recursive: true });

const FPS = 30;
const DURATION_S = 18.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION_S);

const args = process.argv.slice(2);
const faceIdx = args.indexOf('--face');
const customFaceVideo = faceIdx >= 0 ? args[faceIdx + 1] : null;

async function startStaticServer() {
  const srv = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--outDir', 'dist-qa', '--port', '4179', '--strictPort', '--host', '127.0.0.1'],
    { cwd: ROOT, stdio: 'ignore', shell: process.platform === 'win32' }
  );
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:4179/');
      if (r.ok) return srv;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server failed to start');
}

// Slice the 4 escalating Generated Surprised Face reaction panels from art-src/raw/reaction-2x2.jpg
async function sliceGeneratedReactions() {
  const src = path.join(ROOT, 'art-src', 'raw', 'reaction-2x2.jpg');
  const meta = await sharp(src).metadata();
  const hw = Math.floor(meta.width / 2);
  const hh = Math.floor(meta.height / 2);
  const quads = [
    { name: 'r1', left: 0, top: 0 },
    { name: 'r2', left: hw, top: 0 },
    { name: 'r3', left: 0, top: hh },
    { name: 'r4', left: hw, top: hh },
  ];
  const out = {};
  for (const q of quads) {
    const p = path.join(TMP, `${q.name}.png`);
    await sharp(src)
      .extract({ left: q.left, top: q.top, width: hw, height: hh })
      .resize(1080, 620, { fit: 'cover', position: 'north' })
      .png()
      .toFile(p);
    out[q.name] = p;
  }
  return out;
}

function makeCaptionSvg(text, subtext = '', highlight = '#FFC533') {
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeSub = subtext.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const mainSize = text.length > 32 ? 40 : 46;
  return Buffer.from(`
<svg width="1080" height="220" viewBox="0 0 1080 220" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="s" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#000" flood-opacity="0.85"/>
    </filter>
  </defs>
  <g filter="url(#s)">
    <rect x="48" y="24" width="984" height="${subtext ? 156 : 112}" rx="22" fill="rgba(26,16,42,0.94)" stroke="${highlight}" stroke-width="6"/>
    <text x="540" y="96" text-anchor="middle" font-family="Impact, 'Arial Black', sans-serif" font-size="${mainSize}" letter-spacing="1.5" fill="${highlight}" stroke="#1B1128" stroke-width="4" paint-order="stroke">${safe}</text>
    ${subtext ? `<text x="540" y="148" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-weight="800" font-size="30" fill="#FFF8E7">${safeSub}</text>` : ''}
  </g>
</svg>`);
}

function makeReactionFrameSvg(borderColor = '#FFC533', badge = '') {
  return Buffer.from(`
<svg width="1080" height="620" viewBox="0 0 1080 620" xmlns="http://www.w3.org/2000/svg">
  <rect x="10" y="10" width="1060" height="600" rx="28" fill="none" stroke="${borderColor}" stroke-width="10"/>
  ${badge ? `<rect x="28" y="26" width="250" height="50" rx="14" fill="#D92B3A" stroke="#FFF8E7" stroke-width="3"/><text x="153" y="61" text-anchor="middle" font-family="Impact, sans-serif" font-size="28" letter-spacing="1.5" fill="#FFF8E7">${badge}</text>` : ''}
</svg>`);
}

// Mix studio Sneaky Funk music + exact beat-synced comic SFX via ffmpeg!
function buildSyncedPromoAudio(outAudioPath) {
  const pubAudio = path.join(ROOT, 'public', 'audio');
  const inputs = [
    path.join(pubAudio, 'music', 'sneaky_l0.mp3'),
    path.join(pubAudio, 'music', 'sneaky_l1.mp3'),
    path.join(pubAudio, 'music', 'sneaky_l2.mp3'),
    path.join(pubAudio, 'sfx', 'gag_burp.mp3'),
    path.join(pubAudio, 'sfx', 'gag_splash.mp3'),
    path.join(pubAudio, 'sfx', 'gag_honk.mp3'),
    path.join(pubAudio, 'sfx', 'uv_on.mp3'),
    path.join(pubAudio, 'sfx', 'clue_uv.mp3'),
    path.join(pubAudio, 'sfx', 'accuse_drumroll.mp3'),
    path.join(pubAudio, 'sfx', 'stg_busted.mp3'),
  ];

  const args = ['-y', '-loglevel', 'error'];
  for (const inp of inputs) args.push('-i', inp);

  // Sync exact comic SFX timestamps to our Case 5 beats!
  const filter = [
    '[0:a]atrim=0:18,volume=0.55[m0]',
    '[1:a]atrim=0:18,volume=0.42[m1]',
    '[2:a]atrim=0:18,volume=0.35[m2]',
    '[3:a]adelay=4100|4100,volume=1.35[s1]',   // Corgi burp at 4.1s
    '[4:a]adelay=7600|7600,volume=1.35[s2]',   // Underwater quartet splash at 7.6s
    '[5:a]adelay=10900|10900,volume=1.35[s3]', // Swan honk at 10.9s
    '[6:a]adelay=12600|12600,volume=1.3[s4]',  // UV Lamp click at 12.6s
    '[7:a]adelay=13900|13900,volume=1.4[s5]',  // UV crouching outline reveal at 13.9s
    '[8:a]adelay=14800|14800,volume=1.2[s6]',  // Drumroll into accusation at 14.8s
    '[9:a]adelay=16200|16200,volume=1.6[s7]',  // BUSTED! massive stamp & brass stinger at 16.2s
    '[m0][m1][m2][s1][s2][s3][s4][s5][s6][s7]amix=inputs=10:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92,afade=t=out:st=17.4:d=0.6[aout]',
  ].join(';');

  args.push('-filter_complex', filter, '-map', '[aout]', '-t', String(DURATION_S), '-c:a', 'aac', '-b:a', '192k', outAudioPath);
  execFileSync(FFMPEG, args, { stdio: 'pipe' });
}

const srv = await startStaticServer();
const browser = await chromium.launch({ headless: true });

try {
  const reactions = await sliceGeneratedReactions();
  const reactionBufs = {
    r1: fs.readFileSync(reactions.r1),
    r2: fs.readFileSync(reactions.r2),
    r3: fs.readFileSync(reactions.r3),
    r4: fs.readFileSync(reactions.r4),
  };

  // Pre-build punch-zoomed animated reaction variants for smooth breathing/shock energy
  const reactionZoomed = {};
  for (const k of ['r1', 'r2', 'r3', 'r4']) {
    reactionZoomed[k] = await sharp(reactionBufs[k])
      .resize(1188, 682, { fit: 'cover' })
      .extract({ left: 54, top: 24, width: 1080, height: 620 })
      .png()
      .toBuffer();
  }

  const endCardPng = await sharp(path.join(OUT_DIR, 'cover-2x3.png'))
    .resize(1080, 1920, { fit: 'cover' })
    .composite([
      {
        input: makeCaptionSvg('PLAY FREE ON CRAZYGAMES', 'BUSTED! Hidden Clue Detective', '#FFC533'),
        left: 0,
        top: 1580,
      },
    ])
    .png()
    .toBuffer();

  // Capture top gameplay pane (1080x1300) of Case 5 Royal Wedding Cake Kaboom!
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1300 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4179/?qa=1&capture=1&freeze=1&case=c05&mode=classic');
  await page.waitForFunction(() => Boolean(window.__QA__?.ready?.()));
  await page.evaluate(() => window.__QA__.hideHudForVideo(true));

  const targets = await page.evaluate(() => window.__QA__.targets());
  const byId = (id) => targets.find((t) => t.id === id);

  const rawVideoPath = path.join(TMP, 'promo-video.mp4');
  const audioTrackPath = path.join(TMP, 'promo-audio.m4a');
  buildSyncedPromoAudio(audioTrackPath);

  const ff = spawn(
    FFMPEG,
    [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-i', audioTrackPath,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-c:a', 'aac', '-b:a', '192k',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      '-shortest',
      path.join(OUT_DIR, 'promo-viral-9x16.mp4'),
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let ffErr = '';
  ff.stderr.on('data', (d) => (ffErr += d.toString()));

  const writeFrame = (buf) =>
    new Promise((resolve) => {
      if (!ff.stdin.write(buf)) ff.stdin.once('drain', resolve);
      else resolve();
    });

  // Pre-render caption SVGs for zero per-frame lag
  const captions = {
    s1: makeCaptionSvg('THE WEDDING CAKE EXPLODED?!', 'Spot the clues in this 2.5D chaos...'),
    s2: makeCaptionSvg('IS THAT CORGI EATING THE GUARD?!', 'Every wild background gag reacts!', '#FFC533'),
    s3: makeCaptionSvg('THE BAND IS STILL UNDERWATER?!', 'Snorkels + cello = peak detective work', '#3DF5FF'),
    s4: makeCaptionSvg('THE SWAN IS IN LOVE WITH HER HAT', 'Wait... flip on the UV blacklight...', '#FF7C73'),
    s5: makeCaptionSvg('NO WAY! SOMEONE DUCKED EARLY!!', 'THEY KNEW IT WAS ABOUT TO BLOW!!', '#B6FF3B'),
    s6: makeCaptionSvg('WAIT... IT WAS THE GROOM?!', 'BUSTED! Hidden Clue Detective', '#FF4F5E'),
  };
  const frames = {
    normal: makeReactionFrameSvg('#FFC533', ''),
    shock: makeReactionFrameSvg('#B6FF3B', 'LIVE REACTION!'),
  };

  let didGag1 = false;
  let didGag2 = false;
  let didGag3 = false;
  let didUv = false;
  let didUvTap = false;
  let didStamp = false;

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const t = f / FPS;

    if (t >= 16.5) {
      await writeFrame(endCardPng);
      continue;
    }

    let reactKey = 'r1';
    let capBuf = captions.s1;
    let frameBuf = frames.normal;
    let zoomReact = false;

    if (t < 2.4) {
      const u = t / 2.4;
      await page.evaluate(({ u }) => {
        window.__QA__.setCamera(1620, 1020, 0.56 + u * 0.22);
        window.__QA__.setTilt(Math.sin(u * Math.PI) * 0.6, 0.15);
        window.__QA__.advance(1000 / 30);
      }, { u });
      reactKey = 'r1';
      capBuf = captions.s1;
    } else if (t < 6.0) {
      // Beat 2: Frosted Guard & Corgi Wild Gag!
      const u = (t - 2.4) / 3.6;
      const g = byId('c5_g_2');
      await page.evaluate(({ wx, wy, u }) => {
        window.__QA__.setCamera(wx, wy, 0.95 + u * 0.28);
        const pt = window.__QA__.toScreen(wx, wy, 0.66);
        window.__QA__.setPointer(pt.x, pt.y, false);
        window.__QA__.advance(1000 / 30);
      }, { wx: g.world.x, wy: g.world.y, u });
      if (t >= 4.0 && !didGag1) {
        didGag1 = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.66);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: g.world.x, wy: g.world.y });
      }
      reactKey = 'r2';
      zoomReact = t >= 4.0;
      capBuf = captions.s2;
    } else if (t < 9.6) {
      // Beat 3: Underwater String Quartet!
      const u = (t - 6.0) / 3.6;
      const g = byId('c5_g_3');
      await page.evaluate(({ wx, wy, u }) => {
        window.__QA__.setCamera(wx, wy, 1.0 + u * 0.24);
        const pt = window.__QA__.toScreen(wx, wy, 0.78);
        window.__QA__.setPointer(pt.x, pt.y, false);
        window.__QA__.advance(1000 / 30);
      }, { wx: g.world.x, wy: g.world.y, u });
      if (t >= 7.5 && !didGag2) {
        didGag2 = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.78);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: g.world.x, wy: g.world.y });
      }
      reactKey = 'r3';
      zoomReact = t >= 7.5;
      capBuf = captions.s3;
    } else if (t < 12.6) {
      // Beat 4: Swan in Love with Hat!
      const u = (t - 9.6) / 3.0;
      const g = byId('c5_g_1');
      await page.evaluate(({ wx, wy, u }) => {
        window.__QA__.setCamera(wx, wy, 1.05 + u * 0.22);
        const pt = window.__QA__.toScreen(wx, wy, 0.62);
        window.__QA__.setPointer(pt.x, pt.y, false);
        window.__QA__.advance(1000 / 30);
      }, { wx: g.world.x, wy: g.world.y, u });
      if (t >= 10.8 && !didGag3) {
        didGag3 = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.62);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: g.world.x, wy: g.world.y });
      }
      reactKey = 'r3';
      zoomReact = t >= 10.8;
      capBuf = captions.s4;
    } else if (t < 15.6) {
      // Beat 5: UV Blacklight ON -> Crouching Human Outline behind Altar -> MIND-BLOWN SHOCK FACE!
      const u = (t - 12.6) / 3.0;
      const uv = byId('c5_k_02');
      if (!didUv) {
        didUv = true;
        await page.evaluate(() => window.__QA__.setUv(true));
      }
      await page.evaluate(({ wx, wy, u }) => {
        window.__QA__.setCamera(wx, wy, 0.92 + u * 0.35);
        const pt = window.__QA__.toScreen(wx, wy, 0.42);
        window.__QA__.setPointer(pt.x - 160 * (1 - Math.min(1, u * 2)), pt.y, false);
        window.__QA__.advance(1000 / 30);
      }, { wx: uv.world.x, wy: uv.world.y, u });
      if (t >= 14.9 && !didUvTap) {
        didUvTap = true;
        await page.evaluate(({ wx, wy }) => {
          const pt = window.__QA__.toScreen(wx, wy, 0.42);
          window.__QA__.tapScreen(pt.x, pt.y, false);
        }, { wx: uv.world.x, wy: uv.world.y });
      }
      reactKey = 'r4';
      zoomReact = t >= 13.7;
      capBuf = captions.s5;
      frameBuf = frames.shock;
    } else {
      // Beat 6: Prince Gary Accusation + BUSTED! slam!
      const gary = byId('c5_s_d');
      await page.evaluate(({ wx, wy }) => {
        window.__QA__.setUv(false);
        window.__QA__.setCamera(wx, wy, 1.3);
        window.__QA__.advance(1000 / 30);
      }, { wx: gary.world.x, wy: gary.world.y });
      if (t >= 16.0 && !didStamp) {
        didStamp = true;
        await page.evaluate(() => window.__QA__.triggerVisualStamp('busted'));
      }
      reactKey = 'r4';
      zoomReact = true;
      capBuf = captions.s6;
      frameBuf = frames.shock;
    }

    const gameShot = await page.screenshot({ type: 'png' });
    const reactImg = zoomReact ? reactionZoomed[reactKey] : reactionBufs[reactKey];

    // Compose 1080x1920 vertical frame: top 1300px real 2.5D gameplay + bottom 620px Surprised Reaction Face + Caption!
    const composed = await sharp({
      create: { width: 1080, height: 1920, channels: 4, background: { r: 20, g: 12, b: 34, alpha: 1 } },
    })
      .composite([
        { input: gameShot, left: 0, top: 0 },
        { input: reactImg, left: 0, top: 1300 },
        { input: frameBuf, left: 0, top: 1300 },
        { input: capBuf, left: 0, top: 1120 },
      ])
      .png()
      .toBuffer();

    await writeFrame(composed);
  }

  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))));
  });

  // Optional override: if user passes --face webcam.mp4, composite their real face onto the bottom panel!
  if (customFaceVideo && fs.existsSync(customFaceVideo)) {
    const outCustom = path.join(OUT_DIR, 'promo-viral-custom-face-9x16.mp4');
    execFileSync(FFMPEG, [
      '-y', '-loglevel', 'error',
      '-i', path.join(OUT_DIR, 'promo-viral-9x16.mp4'),
      '-i', customFaceVideo,
      '-filter_complex',
      '[1:v]scale=1080:620:force_original_aspect_ratio=increase,crop=1080:620[fc];[0:v][fc]overlay=0:1300[v]',
      '-map', '[v]', '-map', '0:a:0', '-c:v', 'libx264', '-crf', '20', '-c:a', 'copy', '-pix_fmt', 'yuv420p',
      outCustom,
    ]);
    console.log('[capture:promo] Also composed custom facecam promo:', outCustom);
  }

  await ctx.close();
  const sz = (fs.statSync(path.join(OUT_DIR, 'promo-viral-9x16.mp4')).size / 1024 / 1024).toFixed(2);
  console.log(`[capture:promo] Wrote store-assets/promo-viral-9x16.mp4 (${sz} MB, 1080x1920, 18.0s, synced audio + 4-stage generated surprised face!)`);
} finally {
  await browser.close();
  srv.kill();
  fs.rmSync(TMP, { recursive: true, force: true });
}
