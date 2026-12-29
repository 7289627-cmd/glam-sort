import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import { FFMPEG } from '../../lib/ffmpeg.mjs';
import { installAudio, installClock } from './clock.mjs';

export const FPS = 30;
const FRAME_MS = 1000 / FPS;
const AUDIO_SECONDS = 90;
// The last three keep moves and pictures on the frame we asked for, not on Chrome's own real-time threads.
const CHROME = [
  '--mute-audio',
  '--enable-begin-frame-control',
  '--run-all-compositor-stages-before-draw',
  '--disable-threaded-animation',
  '--disable-threaded-scrolling',
  '--disable-checker-imaging',
];

// Chrome draws a frame only when asked to, and hands that exact frame back.
async function openTab(browser, size) {
  const root = await browser.newBrowserCDPSession();
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: size.scale });
  await context.addInitScript(installClock);
  await context.addInitScript(installAudio, AUDIO_SECONDS);
  const { browserContextIds } = await root.send('Target.getBrowserContexts');
  const opened = context.waitForEvent('page');
  await root.send('Target.createTarget', {
    url: 'about:blank',
    width: size.width,
    height: size.height,
    browserContextId: browserContextIds.at(-1),
    enableBeginFrameControl: true,
  });
  const page = await opened;
  return { page, cdp: await context.newCDPSession(page) };
}

function openSegment(file) {
  const input = ['-y', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-'];
  const output = ['-c:v', 'libx264rgb', '-preset', 'veryfast', '-crf', '4', file];
  const child = spawn(FFMPEG, ['-v', 'error', ...input, ...output], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg stopped with code ${code}`))));
  });
  return { child, closed };
}

async function develop(film, screenshot, size) {
  // Chrome sends no picture when nothing moved, so the last one stands.
  if (screenshot !== undefined) film.last = Buffer.from(screenshot, 'base64');
  if (film.last === null) throw new Error('Chrome returned no first picture');
  const [wide, tall] = [film.last.readUInt32BE(16), film.last.readUInt32BE(20)];
  if (wide !== size.width * size.scale || tall !== size.height * size.scale)
    throw new Error(`Chrome drew ${wide}x${tall} instead of ${size.width * size.scale}x${size.height * size.scale}`);
  film.frames += 1;
  if (!film.child.stdin.write(film.last)) await new Promise((done) => film.child.stdin.once('drain', done));
}

// Moves the game on by one video frame, and films it when a film is running.
function shutter(page, cdp, size) {
  const camera = { film: null };
  let ticks = 0;
  camera.frame = async () => {
    const { film } = camera;
    // The first frame starts at the real time: Chrome shares Node's clock, and film can't predate the page.
    ticks = ticks === 0 ? Number(process.hrtime.bigint()) / 1e6 : ticks + FRAME_MS;
    await page.evaluate((ms) => globalThis.recorder.step(ms), FRAME_MS);
    const screenshot = film === null ? undefined : { format: 'png', optimizeForSpeed: true };
    const time = { frameTimeTicks: ticks, interval: FRAME_MS };
    const { screenshotData } = await cdp.send('HeadlessExperimental.beginFrame', { ...time, screenshot });
    if (film === null) return;
    await develop(film, screenshotData, size);
  };
  return camera;
}

// On a very busy PC Chrome can start a move late. That tab is no good for filming, so open a fresh one.
export async function openGame(url, size, tmpDir) {
  for (let left = 4; ; left -= 1) {
    const game = await newGame(size, tmpDir);
    try {
      await load(game, url, size.css);
      return game;
    } catch (error) {
      await game.close();
      if (left === 0) throw error;
      console.warn(`[winter] ${error.message}. Trying again.`);
    }
  }
}

async function newGame(size, tmpDir) {
  const args = [...CHROME, `--force-device-scale-factor=${size.scale}`];
  const browser = await chromium.launch({ args });
  const { page, cdp } = await openTab(browser, size);
  const camera = shutter(page, cdp, size);
  const segments = [];
  let owed = 0;

  const game = {
    page,
    segments,
    state: () => page.evaluate(() => globalThis.__CG_QA__.state()),
    async run(ms) {
      owed += ms;
      for (; owed >= FRAME_MS / 2; owed -= FRAME_MS) await camera.frame();
    },
    async action() {
      const file = path.join(tmpDir, `segment-${segments.length}.mkv`);
      const from = await page.evaluate(() => globalThis.recorder.now());
      camera.film = { ...openSegment(file), file, from, frames: 0, last: null };
    },
    async cut() {
      const { film } = camera;
      camera.film = null;
      film.child.stdin.end();
      await film.closed;
      segments.push({ file: film.file, from: film.from, seconds: film.frames / FPS });
    },
    async sound({ from, seconds }) {
      const text = await page.evaluate(([a, s]) => globalThis.recorder.sound(a, s), [from, seconds]);
      return Buffer.from(text, 'base64');
    },
    close: () => browser.close(),
  };
  return game;
}

// Keeps drawing off camera until the board, its pictures and its sounds are ready.
async function until(game, test, what) {
  for (const end = Date.now() + 60_000; Date.now() < end; await sleep(10)) {
    if (await game.page.evaluate(test)) return;
    await game.run(FRAME_MS);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

async function load(game, url, css) {
  const { page } = game;
  await page.goto(url, { waitUntil: 'commit' });
  await until(game, () => globalThis.__CG_QA__?.sdkLog().includes('loadingStop'), 'the board');
  await page.evaluate(() => {
    const { document, Image, PointerEvent } = globalThis;
    const files = ['winter-salon.svg', 'winter-wide.webp', 'winter-portrait.webp', 'snow-far.svg', 'snow-near.svg'];
    globalThis.warm = files.map((name) => Object.assign(new Image(), { src: `./ui/${name}` }));
    document.querySelector('.cg-root').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  if (css !== undefined) await page.addStyleTag({ content: css });
  await until(
    game,
    () =>
      globalThis.recorder.soundReady() &&
      globalThis.document.fonts.status === 'loaded' &&
      [...globalThis.document.images, ...globalThis.warm].every((img) => img.complete),
    'pictures and sounds',
  );
  await checkMotion(game);
}

// Tile flights must run on the film's clock. If they don't, tiles jump into the tray, so stop here instead.
async function checkMotion(game) {
  await game.page.evaluate(() => {
    globalThis.probe = globalThis.document.body.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 5000 });
  });
  await game.run(500);
  const ms = await game.page.evaluate(() => globalThis.probe.currentTime);
  if (Math.abs(ms - 500) > 2 * FRAME_MS) throw new Error(`Chrome moved ${ms} ms of motion in 500 ms of film`);
}
