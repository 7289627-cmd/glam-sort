import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const W = 640;
const H = 360;

async function fallbackDepth(srcPath) {
  const { data } = await sharp(srcPath).resize(W, H).greyscale().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(W * H);
  for (let y = 0; y < H; y += 1) {
    const ramp = (y / (H - 1)) * 180;
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      const lum = (data[i] ?? 0) * 0.25;
      out[i] = Math.max(0, Math.min(255, Math.round(ramp + lum)));
    }
  }
  return out;
}

async function runDepthModel(srcPath) {
  const { pipeline, RawImage } = await import('@huggingface/transformers');
  const estimator = await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small');
  const tmpPng = `${srcPath}.tmp.png`;
  await sharp(srcPath).resize(W, H).png().toFile(tmpPng);
  try {
    const image = await RawImage.read(tmpPng);
    const result = await estimator(image);
    const depth = result.depth;
    const arr = depth.data;
    const out = Buffer.alloc(depth.width * depth.height);
    for (let i = 0; i < out.length; i += 1) out[i] = arr[i] ?? 128;
    const resized = await sharp(out, { raw: { width: depth.width, height: depth.height, channels: 1 } })
      .resize(W, H)
      .raw()
      .toBuffer();
    return resized;
  } finally {
    if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
  }
}

async function buildDepth(caseId) {
  const platePath = path.join('public/cases', caseId, 'plate.webp');
  if (!fs.existsSync(platePath)) throw new Error(`Missing ${platePath}`);
  let raw;
  let mode = 'depth-anything-v2-small';
  try {
    raw = await runDepthModel(platePath);
  } catch (err) {
    console.warn(`[depth] Model unavailable (${String(err)}), using fallback depth map`);
    raw = await fallbackDepth(platePath);
    mode = 'fallback';
  }
  const webp = await sharp(raw, { raw: { width: W, height: H, channels: 1 } })
    .normalise()
    .blur(1.2)
    .toColourspace('b-w')
    .webp({ quality: 84, effort: 5 })
    .toBuffer();
  const dest = path.join('public/cases', caseId, 'depth.webp');
  fs.writeFileSync(dest, webp);
  process.stdout.write(`[depth] ${dest} (${(webp.length / 1024).toFixed(1)} KB, ${mode})\n`);
}

const caseId = process.argv[2];
if (!caseId) throw new Error('Usage: node scripts/art/depth.mjs <caseId>');
await buildDepth(caseId);
