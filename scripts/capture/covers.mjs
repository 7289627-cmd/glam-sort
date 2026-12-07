/**
 * Generates CrazyGames Static Cover Art (Set A + A/B Set B):
 * - 1920x1080 (16:9 Landscape)
 * - 800x1200  (2:3 Portrait)
 * - 800x800   (1:1 Square)
 * Strict CrazyGames compliance: title text ONLY (no "Play"/"New"/"Free"), no borders,
 * top-left 28%x20% safe zone kept clear for portal badges.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'art-src', 'raw');
const OUT = path.join(ROOT, 'store-assets');
fs.mkdirSync(OUT, { recursive: true });

function makeLogoSvg(width, height, { stampX, stampY, stampScale, rot = -6 }) {
  const w = Math.round(520 * stampScale);
  const h = Math.round(170 * stampScale);
  return Buffer.from(`
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#14091F" flood-opacity="0.72"/>
    </filter>
  </defs>
  <g transform="translate(${stampX}, ${stampY}) rotate(${rot})" filter="url(#sh)">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h * 0.68}" rx="${18 * stampScale}"
          fill="#FFF8E7" stroke="#D92B3A" stroke-width="${12 * stampScale}"/>
    <rect x="${-w / 2 + 8 * stampScale}" y="${-h / 2 + 8 * stampScale}"
          width="${w - 16 * stampScale}" height="${h * 0.68 - 16 * stampScale}" rx="${10 * stampScale}"
          fill="none" stroke="#D92B3A" stroke-width="${3 * stampScale}" stroke-dasharray="${10 * stampScale},${6 * stampScale}"/>
    <text x="0" y="${12 * stampScale}" text-anchor="middle"
          font-family="Impact, 'Arial Black', sans-serif" font-weight="900"
          font-size="${92 * stampScale}" letter-spacing="${4 * stampScale}"
          fill="#D92B3A" stroke="#2A1B3D" stroke-width="${4 * stampScale}" paint-order="stroke">BUSTED!</text>
    <rect x="${-w * 0.44}" y="${h * 0.22}" width="${w * 0.88}" height="${h * 0.34}" rx="${10 * stampScale}"
          fill="#FFC533" stroke="#2A1B3D" stroke-width="${5 * stampScale}"/>
    <text x="0" y="${h * 0.46}" text-anchor="middle"
          font-family="'Segoe UI', Arial, sans-serif" font-weight="900"
          font-size="${31 * stampScale}" letter-spacing="${2.2 * stampScale}"
          fill="#2A1B3D">HIDDEN CLUE DETECTIVE</text>
  </g>
</svg>`);
}

const keyArt = path.join(RAW, 'cover-keyart.jpg');
const weddingPlate = path.join(RAW, 'c05_plate.jpg');
const pipSpr = path.join(ROOT, 'public', 'shared', 'pip_shocked.webp');
const biscuitSpr = path.join(ROOT, 'public', 'shared', 'biscuit_fainted.webp');

// 1. 16:9 Landscape Cover (1920x1080) — Logo bottom-center-left, keeping top-left 28%x20% totally clear!
const svg16x9 = makeLogoSvg(1920, 1080, { stampX: 980, stampY: 915, stampScale: 1.24, rot: -5 });
await sharp(keyArt)
  .resize(1920, 1080, { fit: 'cover' })
  .composite([{ input: svg16x9, top: 0, left: 0 }])
  .png()
  .toFile(path.join(OUT, 'cover-16x9.png'));
await sharp(path.join(OUT, 'cover-16x9.png')).jpeg({ quality: 92 }).toFile(path.join(OUT, 'cover-16x9.jpg'));

// 2. 2:3 Portrait Cover (800x1200) — Seamless Pip + Magnifying Glass + DJ Cat crop, zero pasted stickers!
const svg2x3 = makeLogoSvg(800, 1200, { stampX: 405, stampY: 990, stampScale: 1.18, rot: -4 });
const keyPortraitBg = await sharp(keyArt)
  .resize(2134, 1200, { fit: 'cover' })
  .extract({ left: 870, top: 0, width: 800, height: 1200 })
  .toBuffer();
await sharp(keyPortraitBg)
  .composite([{ input: svg2x3, top: 0, left: 0 }])
  .png()
  .toFile(path.join(OUT, 'cover-2x3.png'));
await sharp(path.join(OUT, 'cover-2x3.png')).jpeg({ quality: 92 }).toFile(path.join(OUT, 'cover-2x3.jpg'));

// 3. 1:1 Square Cover (800x800) — Tight vibrant Pip + Magnifying Glass crop + bold BUSTED! stamp at bottom
const svg1x1 = makeLogoSvg(800, 800, { stampX: 405, stampY: 665, stampScale: 1.12, rot: -5 });
const keySquareBg = await sharp(keyArt)
  .resize(1422, 800, { fit: 'cover' })
  .extract({ left: 530, top: 0, width: 800, height: 800 })
  .toBuffer();
await sharp(keySquareBg)
  .composite([{ input: svg1x1, top: 0, left: 0 }])
  .png()
  .toFile(path.join(OUT, 'cover-1x1.png'));
await sharp(path.join(OUT, 'cover-1x1.png')).jpeg({ quality: 92 }).toFile(path.join(OUT, 'cover-1x1.jpg'));

// 4. Set B A/B Test Cover (1920x1080) — Case 5 Royal Wedding Chaos + Shocked Pip + Fainted Biscuit!
const svg16x9B = makeLogoSvg(1920, 1080, { stampX: 1000, stampY: 880, stampScale: 1.28, rot: -5 });
const pipHeroB = await sharp(pipSpr).resize(440, 440, { fit: 'inside' }).toBuffer();
const biscuitHeroB = await sharp(biscuitSpr).resize(380, 380, { fit: 'inside' }).toBuffer();
await sharp(weddingPlate)
  .resize(1920, 1080, { fit: 'cover' })
  .composite([
    { input: pipHeroB, left: 1410, top: 580 },
    { input: biscuitHeroB, left: 90, top: 730 },
    { input: svg16x9B, top: 0, left: 0 },
  ])
  .png()
  .toFile(path.join(OUT, 'cover-16x9-variantB.png'));

console.log('[store:covers] Generated cover-16x9, cover-2x3, cover-1x1 (+ JPGs & Set B variant) in store-assets/');
