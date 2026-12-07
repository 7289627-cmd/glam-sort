import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import sharp from 'sharp';
import { runFfmpeg, runFfprobeJson } from '../lib/ffmpeg.mjs';

const OUT = 'store-assets';
const COVERS = [
  ['cover-16x9.png', 1920, 1080],
  ['cover-16x9.jpg', 1920, 1080],
  ['cover-2x3.png', 800, 1200],
  ['cover-2x3.jpg', 800, 1200],
  ['cover-1x1.png', 800, 800],
  ['cover-1x1.jpg', 800, 800],
  ['cover-16x9-variantB.png', 1920, 1080],
];

async function checkCovers() {
  for (const [name, w, h] of COVERS) {
    const p = path.join(OUT, name);
    if (!fs.existsSync(p)) throw new Error(`Missing cover: ${p}`);
    const meta = await sharp(p).metadata();
    if (meta.width !== w || meta.height !== h)
      throw new Error(`${name}: expected ${w}x${h}, got ${meta.width}x${meta.height}`);
  }
  process.stdout.write(`[store:verify] All ${COVERS.length} covers PASS\n`);
}

async function checkFrame0MatchesCover(mp4, coverPng, dims) {
  const [w, h] = dims;
  const f0 = path.join(OUT, 'verify', `f0-${path.basename(mp4)}.png`);
  fs.mkdirSync(path.dirname(f0), { recursive: true });
  runFfmpeg(['-y', '-i', mp4, '-frames:v', '1', f0]);
  const [aBuf, bBuf] = await Promise.all([
    sharp(f0).resize(w, h).ensureAlpha().png().toBuffer(),
    sharp(coverPng).resize(w, h).ensureAlpha().png().toBuffer(),
  ]);
  const diff = pixelmatch(PNG.sync.read(aBuf).data, PNG.sync.read(bBuf).data, null, w, h, { threshold: 0.15 });
  const ratio = diff / (w * h);
  if (ratio > 0.03) throw new Error(`${mp4} frame 0 differs from ${coverPng}: ${(ratio * 100).toFixed(2)}%`);
  process.stdout.write(
    `[store:verify] ${path.basename(mp4)} frame 0 matches cover (diff ${(ratio * 100).toFixed(2)}%)\n`,
  );
}

function assertAudio(name, count, expectAudio) {
  if (expectAudio && count === 0) throw new Error(`${name}: expected audio stream`);
  if (!expectAudio && count !== 0) throw new Error(`${name}: hover preview must have 0 audio streams (got ${count})`);
}

function assertVideoDims(name, v, w, h) {
  if (!v || v.width !== w || v.height !== h) throw new Error(`${name}: bad dims ${v?.width}x${v?.height}`);
}

function checkVideo(name, dims, expectAudio) {
  const [w, h] = dims;
  const p = path.join(OUT, name);
  if (!fs.existsSync(p)) throw new Error(`Missing video: ${p}`);
  const mb = fs.statSync(p).size / 1024 / 1024;
  if (mb > 45) throw new Error(`${name}: ${mb.toFixed(2)} MB > 45 MB`);
  const probe = runFfprobeJson(p);
  assertVideoDims(
    name,
    probe.streams.find((s) => s.codec_type === 'video'),
    w,
    h,
  );
  const aCount = probe.streams.filter((s) => s.codec_type === 'audio').length;
  const dur = Number(probe.format.duration);
  if (dur < 15 || dur > 21) throw new Error(`${name}: duration ${dur.toFixed(2)}s out of [15, 21]s`);
  assertAudio(name, aCount, expectAudio);
  process.stdout.write(
    `[store:verify] ${name} PASS (${w}x${h}, ${dur.toFixed(1)}s, ${mb.toFixed(2)} MB, audio=${aCount})\n`,
  );
}

await checkCovers();
checkVideo('hover-16x9.mp4', [1920, 1080], false);
checkVideo('hover-2x3.mp4', [1080, 1620], false);
checkVideo('promo-viral-9x16.mp4', [1080, 1920], true);
await checkFrame0MatchesCover(path.join(OUT, 'hover-16x9.mp4'), path.join(OUT, 'cover-16x9.png'), [960, 540]);
await checkFrame0MatchesCover(path.join(OUT, 'hover-2x3.mp4'), path.join(OUT, 'cover-2x3.png'), [540, 810]);
