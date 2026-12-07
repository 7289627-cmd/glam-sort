import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { runFfprobeJson } from '../lib/ffmpeg.mjs';

const OUT = path.join(process.cwd(), 'store-assets');
let fail = 0;

// 1. Verify exact cover dimensions (CrazyGames 2026 requirements)
const covers = [
  ['cover-16x9.png', 1920, 1080],
  ['cover-2x3.png', 800, 1200],
  ['cover-1x1.png', 800, 800],
  ['cover-16x9-variantB.png', 1920, 1080],
];
for (const [f, ew, eh] of covers) {
  const fp = path.join(OUT, f);
  if (!fs.existsSync(fp)) {
    console.error(`[store:verify] FAIL: missing ${f}`);
    fail++;
    continue;
  }
  const m = await sharp(fp).metadata();
  if (m.width !== ew || m.height !== eh) {
    console.error(`[store:verify] FAIL: ${f} is ${m.width}x${m.height}, expected ${ew}x${eh}`);
    fail++;
  } else {
    console.log(`[store:verify] OK cover ${f}: ${m.width}x${m.height}`);
  }
}

// 2. Verify BOTH CrazyGames Hover Previews: 15-20s, <=45MB, ZERO audio streams, exact dimensions, yuv420p!
const hovers = [
  ['hover-16x9.mp4', 1920, 1080],
  ['hover-2x3.mp4', 1080, 1620],
];
for (const [f, ew, eh] of hovers) {
  const fp = path.join(OUT, f);
  if (!fs.existsSync(fp)) {
    console.error(`[store:verify] FAIL: missing ${f}`);
    fail++;
    continue;
  }
  const mb = fs.statSync(fp).size / 1024 / 1024;
  const info = runFfprobeJson(fp);
  const v = (info.streams || []).find((s) => s.codec_type === 'video');
  const a = (info.streams || []).filter((s) => s.codec_type === 'audio');
  const dur = Number(info.format?.duration || 0);
  if (!v || v.width !== ew || v.height !== eh || v.pix_fmt !== 'yuv420p') {
    console.error(`[store:verify] FAIL: ${f} bad video stream:`, v?.width, v?.height, v?.pix_fmt);
    fail++;
  }
  if (a.length !== 0) {
    console.error(`[store:verify] FAIL: ${f} MUST BE SILENT (found ${a.length} audio streams)!`);
    fail++;
  }
  if (dur < 15.0 || dur > 20.0) {
    console.error(`[store:verify] FAIL: ${f} duration ${dur.toFixed(2)}s outside 15-20s window!`);
    fail++;
  }
  if (mb > 45) {
    console.error(`[store:verify] FAIL: ${f} exceeds 45 MB (${mb.toFixed(2)} MB)`);
    fail++;
  }
  console.log(`[store:verify] OK hover ${f}: ${v?.width}x${v?.height}, ${dur.toFixed(2)}s, ${mb.toFixed(2)} MB, audio_streams=${a.length}`);
}

// 3. Verify Track 2 Viral Surprised-Face Promo (1080x1920, WITH audio)
const promoPath = path.join(OUT, 'promo-viral-9x16.mp4');
if (!fs.existsSync(promoPath)) {
  console.error('[store:verify] FAIL: missing promo-viral-9x16.mp4');
  fail++;
} else {
  const info = runFfprobeJson(promoPath);
  const v = (info.streams || []).find((s) => s.codec_type === 'video');
  const a = (info.streams || []).filter((s) => s.codec_type === 'audio');
  const dur = Number(info.format?.duration || 0);
  const mb = fs.statSync(promoPath).size / 1024 / 1024;
  if (!v || v.width !== 1080 || v.height !== 1920 || a.length < 1) {
    console.error('[store:verify] FAIL: promo-viral-9x16.mp4 invalid streams');
    fail++;
  } else {
    console.log(`[store:verify] OK promo promo-viral-9x16.mp4: ${v.width}x${v.height}, ${dur.toFixed(2)}s, ${mb.toFixed(2)} MB, audio_streams=${a.length}`);
  }
}

if (fail > 0) process.exit(1);
console.log('[store:verify] ALL STORE ASSETS & VIDEOS PASSED!');
