import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const COLS = 16;
const ROWS = 9;
const LETTERS = 'ABCDEFGHIJKLMNOP';

function coarseSvg(w, h) {
  const cw = w / COLS;
  const ch = h / ROWS;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">`];
  for (let c = 0; c <= COLS; c += 1) {
    const x = (c * cw).toFixed(1);
    parts.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#ffd66b" stroke-opacity="0.45" stroke-width="1.5"/>`,
    );
  }
  for (let r = 0; r <= ROWS; r += 1) {
    const y = (r * ch).toFixed(1);
    parts.push(
      `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#ffd66b" stroke-opacity="0.45" stroke-width="1.5"/>`,
    );
  }
  for (let c = 0; c < COLS; c += 1) {
    const x = (c * cw + cw / 2).toFixed(1);
    parts.push(
      `<text x="${x}" y="22" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-size="18" font-family="monospace" text-anchor="middle">${LETTERS[c]}</text>`,
      `<text x="${x}" y="${h - 8}" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-size="18" font-family="monospace" text-anchor="middle">${LETTERS[c]}</text>`,
    );
  }
  for (let r = 0; r < ROWS; r += 1) {
    const y = (r * ch + ch / 2 + 6).toFixed(1);
    parts.push(
      `<text x="16" y="${y}" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-size="18" font-family="monospace" text-anchor="middle">${r + 1}</text>`,
      `<text x="${w - 16}" y="${y}" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-size="18" font-family="monospace" text-anchor="middle">${r + 1}</text>`,
    );
  }
  parts.push('</svg>');
  return Buffer.from(parts.join(''));
}

function fineSvg(size) {
  const step = size / 24;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">`];
  for (let i = 0; i <= 24; i += 1) {
    const pos = (i * step).toFixed(1);
    const maj = i % 4 === 0;
    const op = maj ? '0.65' : '0.3';
    const sw = maj ? '1.5' : '0.8';
    parts.push(
      `<line x1="${pos}" y1="0" x2="${pos}" y2="${size}" stroke="#5ef2ff" stroke-opacity="${op}" stroke-width="${sw}"/>`,
      `<line x1="0" y1="${pos}" x2="${size}" y2="${pos}" stroke="#5ef2ff" stroke-opacity="${op}" stroke-width="${sw}"/>`,
    );
    if (maj && i < 24) {
      parts.push(
        `<text x="${Number(pos) + 12}" y="18" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-size="14" font-family="monospace">${i}</text>`,
        `<text x="8" y="${Number(pos) + 16}" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-size="14" font-family="monospace">${i}</text>`,
      );
    }
  }
  parts.push('</svg>');
  return Buffer.from(parts.join(''));
}

async function renderCoarse(caseId) {
  const outDir = path.join('art-src', caseId, 'grid');
  fs.mkdirSync(outDir, { recursive: true });
  const plate = path.join('public/cases', caseId, 'plate.webp');
  const svg = coarseSvg(1600, 900);
  await sharp(plate)
    .resize(1600, 900)
    .composite([{ input: svg }])
    .png()
    .toFile(path.join(outDir, 'coarse.png'));
  process.stdout.write(`[grid] ${outDir}/coarse.png\n`);
  for (const cand of [path.join('art-src', caseId, 'uv-raw.png'), path.join('art-src', caseId, 'uv-raw.jpg')]) {
    if (!fs.existsSync(cand)) continue;
    await sharp(cand)
      .resize(1600, 900)
      .composite([{ input: svg }])
      .png()
      .toFile(path.join(outDir, 'uv_coarse.png'));
    process.stdout.write(`[grid] ${outDir}/uv_coarse.png\n`);
    break;
  }
}

async function renderFine(caseId) {
  const gridDir = path.join('art-src', caseId, 'grid');
  const cellsPath = path.join(gridDir, 'cells.json');
  const items = JSON.parse(fs.readFileSync(cellsPath, 'utf8'));
  const plate = path.join('public/cases', caseId, 'plate.webp');
  const uv = path.join('art-src', caseId, 'uv-raw.png');
  const cw = 2560 / COLS;
  const ch = 1440 / ROWS;
  const svg = fineSvg(768);
  for (const item of items) {
    const col = LETTERS.indexOf(String(item.cell)[0].toUpperCase());
    const row = Number(String(item.cell).slice(1)) - 1;
    const x0 = Math.max(0, Math.min(2560 - 480, Math.round((col - 1) * cw)));
    const y0 = Math.max(0, Math.min(1440 - 480, Math.round((row - 1) * ch)));
    const src = item.source === 'uv' && fs.existsSync(uv) ? uv : plate;
    const dest = path.join(gridDir, `fine_${item.id}.png`);
    const baseBuf = await sharp(src).resize(2560, 1440).png().toBuffer();
    await sharp(baseBuf)
      .extract({ left: x0, top: y0, width: 480, height: 480 })
      .resize(768, 768)
      .composite([{ input: svg }])
      .png()
      .toFile(dest);
    process.stdout.write(`[grid] ${dest} (origin ${x0},${y0} 480x480)\n`);
  }
}

const caseId = process.argv[2];
if (!caseId) throw new Error('Usage: node scripts/art/grid.mjs <caseId> [--fine]');
if (process.argv.includes('--fine')) await renderFine(caseId);
else await renderCoarse(caseId);
