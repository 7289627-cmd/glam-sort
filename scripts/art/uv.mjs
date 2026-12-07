import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SW = 640;
const SH = 360;
const W = 2560;
const H = 1440;

const px = (buf, i) => buf[i] ?? 0;

function sobelAt(gray, i, w) {
  const gx =
    -px(gray, i - w - 1) +
    px(gray, i - w + 1) -
    2 * px(gray, i - 1) +
    2 * px(gray, i + 1) -
    px(gray, i + w - 1) +
    px(gray, i + w + 1);
  const gy =
    -px(gray, i - w - 1) -
    2 * px(gray, i - w) -
    px(gray, i - w + 1) +
    px(gray, i + w - 1) +
    2 * px(gray, i + w) +
    px(gray, i + w + 1);
  return Math.hypot(gx, gy);
}

function sobel(gray, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) out[y * w + x] = sobelAt(gray, y * w + x, w);
  }
  return out;
}

function nccAt(a, b, dx, dy) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let y = 10; y < SH - 10; y += 2) {
    for (let x = 10; x < SW - 10; x += 2) {
      const va = px(a, y * SW + x);
      const vb = px(b, (y + dy) * SW + (x + dx));
      dot += va * vb;
      na += va * va;
      nb += vb * vb;
    }
  }
  return na > 0 && nb > 0 ? dot / Math.sqrt(na * nb) : 0;
}

function findShift(a, b) {
  let best = { dx: 0, dy: 0, ncc: -1 };
  for (let dy = -8; dy <= 8; dy += 1) {
    for (let dx = -8; dx <= 8; dx += 1) {
      const ncc = nccAt(a, b, dx, dy);
      if (ncc > best.ncc) best = { dx, dy, ncc };
    }
  }
  return best;
}

async function constructedDarkBase(platePath) {
  const { data } = await sharp(platePath).resize(W, H).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const gray = await sharp(platePath).resize(W, H).greyscale().raw().toBuffer();
  const edges = sobel(gray, W, H);
  const out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i += 1) {
    const rim = Math.min(1, px(edges, i) / 520) * 58;
    const p = i * 3;
    out[p] = Math.min(255, Math.round(px(data, p) * 0.14 + rim * 0.65 + 8));
    out[p + 1] = Math.min(255, Math.round(px(data, p + 1) * 0.12 + rim * 0.3 + 5));
    out[p + 2] = Math.min(255, Math.round(px(data, p + 2) * 0.28 + rim * 1.15 + 24));
  }
  return out;
}

function buildMask(zones) {
  const circles = zones
    .filter((z) => z.need === 'uv')
    .map((z) => {
      const [cx, cy, rx, ry] = z.hit;
      return `<ellipse cx="${(cx * W).toFixed(1)}" cy="${(cy * H).toFixed(1)}" rx="${(rx * W * 1.8).toFixed(1)}" ry="${(ry * H * 1.8).toFixed(1)}" fill="white" filter="url(#b)"/>`;
    });
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="b"><feGaussianBlur stdDeviation="24"/></filter></defs><rect width="100%" height="100%" fill="black"/>${circles.join('')}</svg>`,
  );
}

function readZones(caseId) {
  const p = path.join('art-src', caseId, 'zones.draft.json');
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf8')).map((z) => {
    if (Array.isArray(z.hit)) return z;
    const [x0, y0, x1, y1] = z.bbox;
    return { ...z, hit: [(x0 + x1) / 2 / W, (y0 + y1) / 2 / H, ((x1 - x0) / 2 / W) * 1.1, ((y1 - y0) / 2 / H) * 1.1] };
  });
}

function findUvRaw(caseId) {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const p = path.join('art-src', caseId, `uv-raw${ext}`);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function checkAlignment(platePath, uvRaw) {
  if (!uvRaw) return { pass: false, dx: 0, dy: 0, ncc: 0 };
  const pg = await sharp(platePath).resize(SW, SH).greyscale().raw().toBuffer();
  const ug = await sharp(uvRaw).resize(SW, SH).greyscale().raw().toBuffer();
  const s = findShift(sobel(pg, SW, SH), sobel(ug, SW, SH));
  return { ...s, pass: Math.abs(s.dx) <= 1 && Math.abs(s.dy) <= 1 && s.ncc >= 0.55 };
}

function compositeGlow(baseBuf, glowSrc, maskBuf, pass) {
  const out = Buffer.from(baseBuf);
  for (let i = 0; i < W * H; i += 1) {
    const m = px(maskBuf, i) / 255;
    const p = i * 3;
    if (pass && glowSrc) {
      if (m <= 0.01 && px(out, p + 1) > px(out, p) + 40) out[p + 1] = Math.round(px(out, p) + 25);
      continue;
    }
    if (m <= 0.01) continue;
    out[p] = Math.min(255, Math.round(px(out, p) * (1 - m * 0.5) + 30 * m));
    out[p + 1] = Math.min(255, Math.round(px(out, p + 1) * (1 - m * 0.7) + 235 * m));
    out[p + 2] = Math.min(255, Math.round(px(out, p + 2) * (1 - m * 0.7) + 210 * m));
  }
  return out;
}

async function buildUv(caseId) {
  const platePath = path.join('public/cases', caseId, 'plate.webp');
  const uvRaw = findUvRaw(caseId);
  const gate = await checkAlignment(platePath, uvRaw);
  const uvPixels = uvRaw ? await sharp(uvRaw).resize(W, H, { fit: 'cover' }).removeAlpha().raw().toBuffer() : null;
  const baseBuf = gate.pass && uvPixels ? uvPixels : await constructedDarkBase(platePath);
  const maskBuf = await sharp(buildMask(readZones(caseId)))
    .greyscale()
    .raw()
    .toBuffer();
  const out = compositeGlow(baseBuf, uvPixels, maskBuf, gate.pass);
  const webp = await sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .webp({ quality: 78, effort: 5 })
    .toBuffer();
  const dest = path.join('public/cases', caseId, 'uv.webp');
  fs.writeFileSync(dest, webp);
  const status = gate.pass ? 'PASS' : 'FALLBACK';
  process.stdout.write(
    `[uv] ${dest} (${(webp.length / 1024).toFixed(1)} KB, gate=${status}, dx=${gate.dx}, dy=${gate.dy}, ncc=${gate.ncc.toFixed(3)})\n`,
  );
}

const caseId = process.argv[2];
if (!caseId) throw new Error('Usage: node scripts/art/uv.mjs <caseId>');
await buildUv(caseId);
