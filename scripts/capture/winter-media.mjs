// Records every winter video from the current source, headless and silent, with no hand steps:
//   npm run capture:winter            all six
//   npm run capture:winter -- one     only videos whose name contains "one"
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { startStatic } from './serve.mjs';
import { openGame } from './winter/camera.mjs';
import { check, drawCaption, finishClip, finishPreview } from './winter/finish.mjs';
import { loadRules } from './winter/plan.mjs';
import { cleanSweep, honestFail, oneSlotLeft, preview, snowyBoutique } from './winter/scenes.mjs';

const OUT = path.resolve('releases/store-art/winter');
const TMP = path.resolve('qa-artifacts/winter-media');
const SITE = path.join(TMP, 'site');

// CrazyGames wants no cursor in a preview, and the tutorial's little hand looks like one.
const NO_HAND = '.cg-tap-hand { display: none; }';
const PREVIEW = { scene: preview, seconds: [15, 20], audio: 0 };
// TikTok draws over the bottom fifth and the right eighth. This height puts the tray just above that, and
// the slots keep the size they have on a 433 px phone so the last one is never hidden.
const AD_VIEW = { width: 540, height: 860, scale: 2, css: '.cg-dock { --slot: 52px; }' };
const CLIP = { width: 1080, height: 1920, view: AD_VIEW, seconds: [10, 15], audio: 1 };
const VIDEOS = [
  {
    ...PREVIEW,
    name: 'crazygames-preview-landscape-1920x1080',
    cover: 'crazygames-landscape-1920x1080.png',
    width: 1920,
    height: 1080,
    view: { width: 1280, height: 720, scale: 1.5, css: NO_HAND },
  },
  {
    ...PREVIEW,
    name: 'crazygames-preview-portrait-720x1080',
    cover: 'crazygames-portrait-800x1200.png',
    width: 720,
    height: 1080,
    view: { width: 600, height: 900, scale: 1.2, css: NO_HAND },
  },
  { ...CLIP, name: 'ad-1-one-slot-left', scene: oneSlotLeft, text: 'One slot left. Which tile?' },
  { ...CLIP, name: 'ad-2-clean-sweep', scene: cleanSweep, text: 'Clear the last three.' },
  { ...CLIP, name: 'ad-3-snowy-boutique', scene: snowyBoutique, text: 'Match. Earn stars. Decorate.' },
  { ...CLIP, name: 'ad-4-honest-fail', scene: honestFail, text: 'I picked the wrong one.' },
];

function buildSite() {
  const env = { ...process.env, VITE_SEASON: 'winter' };
  const args = ['node_modules/vite/bin/vite.js', 'build', '--mode', 'qa', '--outDir', SITE, '--emptyOutDir'];
  execFileSync(process.execPath, args, { env, stdio: ['ignore', 'ignore', 'inherit'] });
}

// A winter cover wins as soon as one exists; until then the current cover opens the preview.
function findCover(name) {
  const winter = path.join(OUT, name);
  return fs.existsSync(winter) ? winter : path.resolve('releases/store-art', name);
}

async function record(video, url, rules) {
  const tmp = path.join(TMP, video.name);
  fs.mkdirSync(tmp, { recursive: true });
  const game = await openGame(url, video.view, tmp);
  const out = path.join(OUT, `${video.name}.mp4`);
  try {
    await video.scene(game, rules);
    if (video.cover !== undefined) {
      finishPreview(game.segments, findCover(video.cover), [video.width, video.height], out);
    } else {
      const caption = path.join(tmp, 'caption.png');
      await drawCaption(video, caption);
      finishClip(game.segments[0], caption, await game.sound(game.segments[0]), out);
    }
  } finally {
    await game.close();
  }
  console.warn(`[winter] ${check(out, video)}`);
}

const only = process.argv[2] ?? '';
const chosen = VIDEOS.filter((v) => v.name.includes(only));
if (chosen.length === 0) throw new Error(`No video is called ${only}`);
fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(TMP, { recursive: true, force: true });
buildSite();
const rules = await loadRules();
const server = await startStatic(SITE, 0);
try {
  for (const video of chosen) await record(video, `http://127.0.0.1:${server.address().port}/?cg=1`, rules);
} finally {
  server.close();
}
fs.rmSync(TMP, { recursive: true, force: true });
