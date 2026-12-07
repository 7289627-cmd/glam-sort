import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

function findSrc(dir, base) {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const p = path.join(dir, `${base}${ext}`);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function encodeBudget(input, spec) {
  for (let q = spec.q; q >= 50; q -= 6) {
    const buf = await sharp(input)
      .resize(spec.w, spec.h, { fit: 'cover', position: 'centre' })
      .webp({ quality: q, effort: 5 })
      .toBuffer();
    if (buf.length <= spec.maxKb * 1024 || q <= 54) return buf;
  }
  throw new Error(`Could not encode ${input}`);
}

async function prepTiles() {
  const src = findSrc('art-src/ui', 'tiles-raw');
  if (!src) throw new Error('Missing art-src/ui/tiles-raw.{png,jpg}');
  const meta = await sharp(src).metadata();
  const cellW = Math.floor((meta.width ?? 1024) / 4);
  const cellH = Math.floor((meta.height ?? 512) / 2);
  const composites = [];
  for (let i = 0; i < 7; i += 1) {
    const left = (i % 4) * cellW;
    const top = Math.floor(i / 4) * cellH;
    const padX = Math.floor(cellW * 0.08);
    const padY = Math.floor(cellH * 0.08);
    const tile = await sharp(src)
      .extract({ left: left + padX, top: top + padY, width: cellW - padX * 2, height: cellH - padY * 2 })
      .resize(128, 128, { fit: 'cover' })
      .png()
      .toBuffer();
    composites.push({ input: tile, left: i * 128, top: 0 });
  }
  fs.mkdirSync('public/ui', { recursive: true });
  const out = await sharp({
    create: { width: 896, height: 128, channels: 4, background: { r: 14, g: 11, b: 16, alpha: 1 } },
  })
    .composite(composites)
    .webp({ quality: 82, effort: 5 })
    .toBuffer();
  fs.writeFileSync('public/ui/tiles.webp', out);
  process.stdout.write(`[prep] public/ui/tiles.webp (${(out.length / 1024).toFixed(1)} KB)\n`);
}

async function prepCase(caseId) {
  const srcDir = path.join('art-src', caseId);
  const outDir = path.join('public/cases', caseId);
  fs.mkdirSync(outDir, { recursive: true });
  const jobs = [
    ['plate', 2560, 1440, 900, 82],
    ['open-1', 1600, 900, 160, 78],
    ['open-2', 1600, 900, 160, 78],
    ['open-3', 1600, 900, 160, 78],
  ];
  for (const [name, w, h, maxKb, q] of jobs) {
    const src = findSrc(srcDir, name);
    if (!src) continue;
    const buf = await encodeBudget(src, { w, h, maxKb, q });
    const dest = path.join(outDir, `${name}.webp`);
    fs.writeFileSync(dest, buf);
    process.stdout.write(`[prep] ${dest} (${(buf.length / 1024).toFixed(1)} KB)\n`);
  }
}

const arg = process.argv[2];
if (!arg) throw new Error('Usage: node scripts/art/prep.mjs <caseId|--tiles>');
if (arg === '--tiles') await prepTiles();
else await prepCase(arg);
