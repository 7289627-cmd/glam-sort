import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'art-src/store/cover-keyart.jpg';
const OUT = 'store-assets';
fs.mkdirSync(OUT, { recursive: true });

function lockupSvg(w, h, cfg) {
  const { tx, ty, size, subSize, stamp, align, topShade } = cfg;
  const anc = align ?? 'start';
  const bx = anc === 'middle' ? tx - size * 2.1 : tx - 14;
  const bw = size * 4.2;
  const stampEl = stamp
    ? `<g transform="translate(${tx + 220},${ty + Math.round(size * 0.96)}) rotate(-4)"><rect x="-176" y="-26" width="352" height="52" rx="12" fill="rgba(235,38,104,0.96)" stroke="#fff2b2" stroke-width="4"/><text x="0" y="9" text-anchor="middle" fill="#fff8de" font-family="Georgia,serif" font-weight="900" font-size="24" letter-spacing="4">FIND THE CULPRIT</text></g>`
    : '';
  const shade = topShade
    ? `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#260c40" stop-opacity="0.98"/><stop offset="22%" stop-color="#260c40" stop-opacity="0.88"/><stop offset="38%" stop-color="#260c40" stop-opacity="0"/></linearGradient>`
    : `<radialGradient id="g" cx="24%" cy="18%" r="48%"><stop offset="0%" stop-color="#260c40" stop-opacity="0.65"/><stop offset="100%" stop-color="#260c40" stop-opacity="0"/></radialGradient>`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <defs>${shade}<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff9db"/><stop offset="55%" stop-color="#ffd166"/><stop offset="100%" stop-color="#ff8c42"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#g)"/>
      <text x="${tx}" y="${ty}" text-anchor="${anc}" font-family="Georgia,'Times New Roman',serif" font-weight="900" font-size="${size}" letter-spacing="5" fill="#9c144a" stroke="#9c144a" stroke-width="${Math.round(size * 0.14)}" stroke-linejoin="round">BUSTED!</text>
      <text x="${tx}" y="${ty}" text-anchor="${anc}" font-family="Georgia,'Times New Roman',serif" font-weight="900" font-size="${size}" letter-spacing="5" fill="url(#gold)">BUSTED!</text>
      <rect x="${bx}" y="${ty + Math.round(size * 0.14)}" width="${bw}" height="4" rx="2" fill="#ff4d7d" opacity="0.95"/>
      <text x="${tx}" y="${ty + Math.round(size * 0.54)}" text-anchor="${anc}" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="${subSize}" letter-spacing="4" fill="#260c40" stroke="#260c40" stroke-width="${Math.round(subSize * 0.22)}" stroke-linejoin="round">GLAM WHODUNNIT MYSTERIES</text>
      <text x="${tx}" y="${ty + Math.round(size * 0.54)}" text-anchor="${anc}" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="${subSize}" letter-spacing="4" fill="#ffe6f2">GLAM WHODUNNIT MYSTERIES</text>
      ${stampEl}
    </svg>`,
  );
}

async function saveCover(name, base, dims, lockup) {
  const [w, h] = dims;
  const buf = await base
    .composite([{ input: lockupSvg(w, h, lockup) }])
    .png()
    .toBuffer();
  await sharp(buf)
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, `${name}.png`));
  if (!name.includes('variantB'))
    await sharp(buf)
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(path.join(OUT, `${name}.jpg`));
  process.stdout.write(`[covers] Wrote ${OUT}/${name}.png (${w}x${h})\n`);
}

await saveCover('cover-16x9', sharp(SRC).resize(1920, 1080, { fit: 'cover', position: 'centre' }), [1920, 1080], {
  tx: 96,
  ty: 206,
  size: 150,
  subSize: 44,
  stamp: false,
});
await saveCover(
  'cover-16x9-variantB',
  sharp(SRC).resize(1920, 1080, { fit: 'cover', position: 'centre' }),
  [1920, 1080],
  {
    tx: 96,
    ty: 206,
    size: 150,
    subSize: 44,
    stamp: true,
  },
);
const p23 = sharp(SRC)
  .resize(800, 960, { fit: 'cover', position: 'right' })
  .extend({ top: 240, bottom: 0, left: 0, right: 0, background: '#260c40' });
await saveCover('cover-2x3', p23, [800, 1200], {
  tx: 400,
  ty: 148,
  size: 112,
  subSize: 28,
  align: 'middle',
  topShade: true,
});
const p11 = sharp(SRC)
  .resize(800, 620, { fit: 'cover', position: 'right' })
  .extend({ top: 180, bottom: 0, left: 0, right: 0, background: '#260c40' });
await saveCover('cover-1x1', p11, [800, 800], {
  tx: 400,
  ty: 112,
  size: 96,
  subSize: 24,
  align: 'middle',
  topShade: true,
});
