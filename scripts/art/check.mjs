import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SPECS = [
  ['plate.webp', 2560, 1440, 900],
  ['uv.webp', 2560, 1440, 450],
  ['depth.webp', 640, 360, 40],
  ['open-1.webp', 1600, 900, 160],
  ['open-2.webp', 1600, 900, 160],
  ['open-3.webp', 1600, 900, 160],
];

async function checkCase(caseId) {
  const dir = path.join('public/cases', caseId);
  const files = fs.readdirSync(dir).sort();
  const expected = SPECS.map((s) => s[0]).sort();
  if (files.join(',') !== expected.join(',')) throw new Error(`${caseId}: unexpected files [${files.join(', ')}]`);
  let totalKb = 0;
  for (const [name, w, h, maxKb] of SPECS) {
    const full = path.join(dir, name);
    const kb = fs.statSync(full).size / 1024;
    totalKb += kb;
    const meta = await sharp(full).metadata();
    if (meta.width !== w || meta.height !== h) {
      throw new Error(`${full}: expected ${w}x${h}, got ${meta.width}x${meta.height}`);
    }
    if (kb > maxKb) throw new Error(`${full}: ${kb.toFixed(1)} KB > ${maxKb} KB`);
  }
  process.stdout.write(`[art:check] ${caseId} PASS (${(totalKb / 1024).toFixed(2)} MB)\n`);
}

const arg = process.argv[2];
const ids = arg ? [arg] : fs.readdirSync('public/cases').sort();
for (const id of ids) await checkCase(id);
