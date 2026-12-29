import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { runFfmpeg, runFfprobeJson } from '../../lib/ffmpeg.mjs';

const FONT = 'node_modules/@fontsource/playfair-display/files/playfair-display-latin-800-normal.woff2';
const FADE = 0.4;
const BT709 = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const H264 = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', ...BT709, '-movflags', '+faststart'];
// Films stay in RGB until this last step, so pinks and golds are converted once and labelled right.
const TO_VIDEO = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p';

// The ad line sits where the game's tab row is, and plum runs on below the boosters. That keeps the
// board, tray and words clear of what TikTok draws over the bottom fifth and right edge.
export async function drawCaption({ text, width, height, view }, file) {
  const font = fs.readFileSync(FONT).toString('base64');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<style>
      @font-face { font-family: Glam; src: url(data:font/woff2;base64,${font}); }
      body { margin: 0; }
      p { position: absolute; top: 120px; width: 100%; height: 108px; margin: 0;
        display: grid; place-items: center; font: 58px/1 Glam; color: #fff5df;
        background: linear-gradient(#421a46, #2a1638); text-shadow: 0 3px 0 #1d0b26; }
      i { position: absolute; top: ${view.height * view.scale}px; bottom: 0; width: 100%; background: #2a1638; }
    </style><p>${text}</p><i></i>`);
    await page.evaluate(() => globalThis.document.fonts.ready);
    await page.screenshot({ path: file, omitBackground: true });
  } finally {
    await browser.close();
  }
}

export function finishPreview(segments, cover, size, out) {
  const [w, h] = size;
  const [first, second] = segments;
  const same = 'fps=30,settb=1/30,format=gbrp,setsar=1';
  const filter = [
    `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},${same}[c]`,
    `[1:v]${same}[a]`,
    `[2:v]${same}[b]`,
    `[c][a]xfade=duration=${FADE}:offset=0.8[ca]`,
    `[ca][b]xfade=duration=0.2:offset=${0.8 + first.seconds - 0.2},${TO_VIDEO}[v]`,
  ].join(';');
  const inputs = [
    '-loop',
    '1',
    '-framerate',
    '30',
    '-t',
    String(0.8 + FADE),
    '-i',
    cover,
    '-i',
    first.file,
    '-i',
    second.file,
  ];
  runFfmpeg(['-v', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', '[v]', '-an', ...H264, out]);
}

export function finishClip(segment, caption, pcm, out) {
  const wav = `${segment.file}.f32`;
  fs.writeFileSync(wav, pcm);
  const end = segment.seconds - 0.4;
  const filter = `[0:v]pad=1080:1920:0:0[g];[g][1:v]overlay=0:0:format=gbrp,${TO_VIDEO}[v];[2:a]volume=-2dB,alimiter=limit=0.89:level=0,afade=t=out:st=${end}:d=0.4[a]`;
  const inputs = ['-i', segment.file, '-i', caption, '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', wav];
  const audio = ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000'];
  runFfmpeg([
    '-v',
    'error',
    '-y',
    ...inputs,
    '-filter_complex',
    filter,
    '-map',
    '[v]',
    '-map',
    '[a]',
    ...audio,
    ...H264,
    out,
  ]);
}

export function check(file, want) {
  const { streams, format } = runFfprobeJson(file);
  const video = streams.find((s) => s.codec_type === 'video');
  const audio = streams.filter((s) => s.codec_type === 'audio').length;
  const seconds = Number(format.duration);
  const mb = fs.statSync(file).size / 1024 / 1024;
  const line = `${path.basename(file)}: ${video.width}x${video.height}, ${seconds.toFixed(1)} s, ${audio} audio, ${mb.toFixed(1)} MB`;
  const wrong = [
    video.width !== want.width || video.height !== want.height,
    seconds < want.seconds[0] || seconds > want.seconds[1],
    audio !== want.audio,
  ];
  if (wrong.some(Boolean)) throw new Error(`Not usable. ${line}`);
  return line;
}
