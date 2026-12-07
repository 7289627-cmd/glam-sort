import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const W = 2560;
const H = 1440;
const DW = 640;
const DH = 360;
const CASES = ['manor', 'express', 'masquerade', 'lighthouse'];

function toEllipse(z) {
  if (Array.isArray(z.hit)) return z.hit.map((v) => Number(v.toFixed(4)));
  const [x0, y0, x1, y1] = z.bbox;
  const cx = (x0 + x1) / 2 / W;
  const cy = (y0 + y1) / 2 / H;
  const rx = ((x1 - x0) / 2 / W) * 1.1;
  const ry = ((y1 - y0) / 2 / H) * 1.1;
  return [cx, cy, rx, ry].map((v) => Number(v.toFixed(4)));
}

function medianDepth(depthBuf, hit) {
  const [cx, cy, rx, ry] = hit;
  const vals = [];
  const x0 = Math.max(0, Math.floor((cx - rx) * DW));
  const x1 = Math.min(DW - 1, Math.ceil((cx + rx) * DW));
  const y0 = Math.max(0, Math.floor((cy - ry) * DH));
  const y1 = Math.min(DH - 1, Math.ceil((cy + ry) * DH));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) vals.push((depthBuf[y * DW + x] ?? 128) / 255);
  }
  vals.sort((a, b) => a - b);
  return Number((vals[Math.floor(vals.length / 2)] ?? 0.55).toFixed(3));
}

function inBounds(hit) {
  const [x, y, rx, ry] = hit;
  return x - rx >= 0 && x + rx <= 1 && y - ry >= 0 && y + ry <= 1;
}

function checkPairOverlap(a, b) {
  if ((a.need === 'uv') !== (b.need === 'uv')) return;
  const dist = Math.hypot((a.hit[0] - b.hit[0]) / (a.hit[2] + b.hit[2]), (a.hit[1] - b.hit[1]) / (a.hit[3] + b.hit[3]));
  if (dist < 0.75) console.warn(`[zones] WARN overlap: ${a.id} <-> ${b.id} (${dist.toFixed(2)})`);
}

function validateZones(zones) {
  for (const z of zones) {
    if (!inBounds(z.hit)) throw new Error(`Zone out of bounds: ${z.id}`);
  }
  for (let i = 0; i < zones.length; i += 1) {
    for (let j = i + 1; j < zones.length; j += 1) checkPairOverlap(zones[i], zones[j]);
  }
}

async function renderSheet(caseId, zones) {
  const plate = path.join('public/cases', caseId, 'plate.webp');
  const uv = path.join('public/cases', caseId, 'uv.webp');
  const cols = 4;
  const rows = Math.ceil(zones.length / cols);
  const cw = 260;
  const ch = 300;
  const comps = [];
  for (let i = 0; i < zones.length; i += 1) {
    const z = zones[i];
    const [cx, cy, rx, ry] = z.hit;
    const half = Math.max(rx * W, ry * H) * 1.6;
    const side = Math.min(700, Math.max(96, Math.round(half * 2)));
    const left = Math.max(0, Math.min(W - side, Math.round(cx * W - side / 2)));
    const top = Math.max(0, Math.min(H - side, Math.round(cy * H - side / 2)));
    const src = z.need === 'uv' && fs.existsSync(uv) ? uv : plate;
    const crop = await sharp(src).extract({ left, top, width: side, height: side }).resize(220, 220).png().toBuffer();
    const ox = (i % cols) * cw + 20;
    const oy = Math.floor(i / cols) * ch + 16;
    const tag = `${z.id} [${z.need}${z.exhibit ? `/${z.exhibit}` : ''}]`;
    const lbl = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="58"><rect width="240" height="58" fill="#181412"/><text x="8" y="22" fill="#f2d28b" font-size="14" font-family="monospace">${tag}</text><text x="8" y="44" fill="#fff" font-size="13" font-family="sans-serif">${z.label}</text></svg>`,
    );
    comps.push({ input: crop, left: ox, top: oy }, { input: lbl, left: ox - 10, top: oy + 224 });
  }
  const outDir = path.join('art-src', caseId, 'verify');
  fs.mkdirSync(outDir, { recursive: true });
  await sharp({
    create: { width: cols * cw, height: rows * ch, channels: 4, background: { r: 16, g: 13, b: 12, alpha: 1 } },
  })
    .composite(comps)
    .png()
    .toFile(path.join(outDir, 'sheet.png'));
  process.stdout.write(`[zones] ${outDir}/sheet.png\n`);
}

const NEED_COLOR = { uv: '#4ef2d8', loupe: '#ff9f43', eye: '#ffd66b' };

async function renderOverlay(caseId, zones) {
  const plate = path.join('public/cases', caseId, 'plate.webp');
  const ow = 1600;
  const oh = 900;
  const shapes = zones.map((z) => {
    const [cx, cy, rx, ry] = z.hit;
    const col = NEED_COLOR[z.need] ?? '#ffd66b';
    return `<ellipse cx="${(cx * ow).toFixed(1)}" cy="${(cy * oh).toFixed(1)}" rx="${(rx * ow).toFixed(1)}" ry="${(ry * oh).toFixed(1)}" fill="none" stroke="${col}" stroke-width="2.5"/><text x="${(cx * ow).toFixed(1)}" y="${(cy * oh - ry * oh - 4).toFixed(1)}" fill="${col}" stroke="#000" stroke-width="3" paint-order="stroke" font-size="13" font-family="monospace" text-anchor="middle">${z.id}</text>`;
  });
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ow}" height="${oh}">${shapes.join('')}</svg>`,
  );
  const out = path.join('art-src', caseId, 'verify', 'overlay.png');
  await sharp(plate)
    .resize(ow, oh)
    .composite([{ input: svg }])
    .png()
    .toFile(out);
  process.stdout.write(`[zones] ${out}\n`);
}

function formatZone(z) {
  const ex = z.kind === 'exhibit' ? `, exhibit: '${z.exhibit}'` : '';
  return `    { kind: '${z.kind}', id: '${z.id}', label: '${z.label.replace(/'/g, "\\'")}', need: '${z.need}'${ex}, hit: [${z.hit.join(', ')}], z: ${z.z} },`;
}

async function compileCase(caseId) {
  const draftPath = path.join('art-src', caseId, 'zones.draft.json');
  if (!fs.existsSync(draftPath)) return [];
  const depthPath = path.join('public/cases', caseId, 'depth.webp');
  const depthBuf = fs.existsSync(depthPath)
    ? await sharp(depthPath).resize(DW, DH).greyscale().raw().toBuffer()
    : Buffer.alloc(DW * DH, 140);
  const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
  const zones = draft.map((z) => {
    const hit = toEllipse(z);
    return { ...z, hit, z: medianDepth(depthBuf, hit) };
  });
  validateZones(zones);
  return zones;
}

const caseId = process.argv[2];
if (!caseId) throw new Error('Usage: node scripts/art/zones.mjs <caseId> [--write]');
const zones = await compileCase(caseId);
await renderSheet(caseId, zones);
await renderOverlay(caseId, zones);
if (process.argv.includes('--write')) {
  const blocks = [];
  for (const id of CASES) {
    const list = await compileCase(id);
    blocks.push(`  ${id}: [\n${list.map(formatZone).join('\n')}\n  ],`);
  }
  const ts = `// GENERATED by scripts/art/zones.mjs — never hand-edit.\nimport type { CaseId, ClueZone } from '../core/types';\n\nexport const ZONES: Readonly<Record<CaseId, readonly ClueZone[]>> = {\n${blocks.join('\n')}\n};\n`;
  fs.writeFileSync('src/content/zones.gen.ts', ts);
  process.stdout.write('[zones] Wrote src/content/zones.gen.ts\n');
}
