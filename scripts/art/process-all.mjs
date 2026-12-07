/**
 * BUSTED! Hidden Clue Detective — Complete Image-First 2.5D Art Processor
 * - Ingests all 6 diorama plates, generates normalized WebP plates (2560x1440, <=1.2MB) + 800x450 2.5D depth maps.
 * - Extracts EVERY cell from all 13 sprite sheets (Main Cast + 6 Props + 6 Actors) via exterior BFS flood-fill
 *   + chroma-key color decontamination (eliminating magenta/green edge halos while keeping interior whites solid!).
 * - Saves clean raw copies in art-src/raw/ and trimmed WebP sprites in public/shared/ and public/cases/c01..c06/.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const BRAIN =
  'C:/Users/omar0/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/aee35522-0af4-417f-95ee-9f285655c42d';
const RAW_DIR = path.join(ROOT, 'art-src', 'raw');
const PUB = path.join(ROOT, 'public');

fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(path.join(PUB, 'shared'), { recursive: true });

const SOURCES = {
  cast: `${BRAIN}/detective_characters_sheet_1796616318088.jpg`,
  coverKey: `${BRAIN}/crazygames_cover_key_art_v2_1796616896380.jpg`,
  reactionGrid: `${BRAIN}/gamer_reaction_2x2_grid_v2_1796616893595.jpg`,
  cases: {
    c01: {
      plate: `${BRAIN}/ss_meowjesty_sun_deck_1796616315501.jpg`,
      items: `${BRAIN}/prop_sprite_sheet_fixed_1796616336376.jpg`,
      actors: `${BRAIN}/character_sprite_sheet_v3_1796616357105.jpg`,
    },
    c02: {
      plate: `${BRAIN}/case2_wax_museum_bakeoff_clean_1796616466302.jpg`,
      items: `${BRAIN}/prop_sprite_sheet_1796616447863.jpg`,
      actors: `${BRAIN}/character_sprite_sheet_8_figurines_v2_1796616470148.jpg`,
    },
    c03: {
      plate: `${BRAIN}/case3_milky_whey_diner_1796616620947.jpg`,
      items: `${BRAIN}/space_diner_props_sheet_notext_1796616466745.jpg`,
      actors: `${BRAIN}/diner_characters_sprite_sheet_1796616626633.jpg`,
    },
    c04: {
      plate: `${BRAIN}/case4_renaissance_faire_diorama_1796616444647.jpg`,
      items: `${BRAIN}/diorama_props_sheet_v3_1796616774886.jpg`,
      actors: `${BRAIN}/character_sprite_sheet_1796616730139.jpg`,
    },
    c05: {
      plate: `${BRAIN}/case5_fluffenstein_palace_pavilion_1796616621767.jpg`,
      items: `${BRAIN}/case5_props_sprite_sheet_1796616730953.jpg`,
      actors: `${BRAIN}/character_sprite_sheet_royal_wedding_1796616730979.jpg`,
    },
    c06: {
      plate: `${BRAIN}/case6_lucky_kraken_1796616621857.jpg`,
      items: `${BRAIN}/arcade_props_sprite_sheet_1796616875039.jpg`,
      actors: `${BRAIN}/arcade_characters_clay_felt_sheet_v2_1796616917860.jpg`,
    },
  },
};

function colorDist(r, g, b, br, bg, bb) {
  const dr = r - br;
  const dg = g - bg;
  const db = b - bb;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Extracts one grid cell with exterior BFS chroma flood-fill + edge color decontamination.
 */
async function extractCell(srcPath, rect, outPath, { maxDim = 260, bgThreshold = 68 } = {}) {
  const { data, info } = await sharp(srcPath)
    .extract(rect)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;

  // Sample background RGB from median of 8 perimeter border points
  const samplePts = [
    [2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3],
    [Math.floor(w / 2), 2], [Math.floor(w / 2), h - 3],
    [2, Math.floor(h / 2)], [w - 3, Math.floor(h / 2)],
  ];
  const rs = [], gs = [], bs = [];
  for (const [sx, sy] of samplePts) {
    const p = (sy * w + sx) * 4;
    rs.push(data[p]); gs.push(data[p + 1]); bs.push(data[p + 2]);
  }
  rs.sort((a, b) => a - b); gs.sort((a, b) => a - b); bs.sort((a, b) => a - b);
  const br = rs[4], bg = gs[4], bb = bs[4];

  // Exterior BFS flood-fill
  const visited = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  let head = 0, tail = 0;

  const seed = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (colorDist(data[p], data[p + 1], data[p + 2], br, bg, bb) < bgThreshold + 16) {
      visited[idx] = 1;
      isBg[idx] = 1;
      q[tail++] = idx;
    }
  };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }

  while (head < tail) {
    const idx = q[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    const nb = [
      x > 0 ? idx - 1 : -1,
      x < w - 1 ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y < h - 1 ? idx + w : -1,
    ];
    for (const n of nb) {
      if (n < 0 || visited[n]) continue;
      const p = n * 4;
      if (colorDist(data[p], data[p + 1], data[p + 2], br, bg, bb) < bgThreshold) {
        visited[n] = 1;
        isBg[n] = 1;
        q[tail++] = n;
      }
    }
  }

  // Clear interior enclosed chroma pockets (e.g. inside lobster ladder rungs, arm loops, handles)
  const isMagentaBg = br > 180 && bb > 180 && bg < 90;
  const isGreenBg = bg > 180 && br < 90 && bb < 90;
  if (isMagentaBg || isGreenBg) {
    for (let i = 0; i < w * h; i++) {
      if (isBg[i]) continue;
      const p = i * 4;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      const d = colorDist(r, g, b, br, bg, bb);
      if (d < bgThreshold * 0.95) {
        if (isMagentaBg && r > 175 && b > 175 && g < 115) isBg[i] = 1;
        else if (isGreenBg && g > 175 && r < 115 && b < 115) isBg[i] = 1;
      }
    }
  }

  // Clear tiny isolated background speckles / keep main connected components (> 1.5% of largest)
  const compId = new Int32Array(w * h);
  let nextComp = 1;
  let bestSize = 0;
  const sizes = [0];
  const q2 = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (isBg[i] || compId[i] !== 0) continue;
    const cid = nextComp++;
    let h2 = 0, t2 = 0;
    compId[i] = cid;
    q2[t2++] = i;
    while (h2 < t2) {
      const cur = q2[h2++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      const nb = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1,
      ];
      for (const n of nb) {
        if (n >= 0 && !isBg[n] && compId[n] === 0) {
          compId[n] = cid;
          q2[t2++] = n;
        }
      }
    }
    sizes.push(t2);
    if (t2 > bestSize) bestSize = t2;
  }

  for (let i = 0; i < w * h; i++) {
    if (!isBg[i] && sizes[compId[i]] < bestSize * 0.012) {
      isBg[i] = 1;
    }
  }

  // Soft edge feather + chroma-spill color decontamination on 1-2px border around bg
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (isBg[i]) {
      data[p + 3] = 0;
      continue;
    }
    const x = i % w;
    const y = (i - x) / w;

    // Check if adjacent to background for fringe decontamination
    let touchesBg = false;
    if (x > 0 && isBg[i - 1]) touchesBg = true;
    else if (x < w - 1 && isBg[i + 1]) touchesBg = true;
    else if (y > 0 && isBg[i - w]) touchesBg = true;
    else if (y < h - 1 && isBg[i + w]) touchesBg = true;

    const dist = colorDist(data[p], data[p + 1], data[p + 2], br, bg, bb);
    if (touchesBg && dist < bgThreshold * 1.65) {
      const alpha = Math.max(0, Math.min(1, (dist - bgThreshold * 0.72) / (bgThreshold * 0.93)));
      data[p + 3] = Math.round(alpha * 255);
      if (alpha > 0.08 && alpha < 0.98) {
        // Decontaminate chroma spill: fg = (c - (1 - a) * bg) / a
        data[p] = Math.max(0, Math.min(255, Math.round((data[p] - (1 - alpha) * br) / alpha)));
        data[p + 1] = Math.max(0, Math.min(255, Math.round((data[p + 1] - (1 - alpha) * bg) / alpha)));
        data[p + 2] = Math.max(0, Math.min(255, Math.round((data[p + 2] - (1 - alpha) * bb) / alpha)));
      }
    }

    if (data[p + 3] > 16) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  // Fallback crop if empty
  if (maxX <= minX || maxY <= minY) {
    minX = 4; minY = 4; maxX = w - 5; maxY = h - 5;
  }
  const pad = 4;
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

  await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: cx, top: cy, width: cw, height: ch })
    .resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 86, alphaQuality: 92, effort: 5, smartSubsample: true })
    .toFile(outPath);
}

/** Synthesizes a smooth 800x450 2.5D diorama depth map (near = bright bottom + local structure relief). */
async function buildDepthMap(platePath, outPath) {
  const w = 800;
  const h = 450;
  const { data } = await sharp(platePath)
    .resize(w, h, { fit: 'fill' })
    .greyscale()
    .blur(5)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const out = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) {
    // Base perspective ramp: top far (0.15) -> bottom near (0.92)
    const yNorm = y / (h - 1);
    const ramp = 0.14 + 0.78 * Math.pow(yNorm, 0.92);
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const lum = data[idx] / 255;
      // Blend gentle structure relief (bright elevated roofs/tables pop slightly closer)
      const val = Math.max(0, Math.min(1, ramp * 0.78 + lum * 0.22));
      out[idx] = Math.round(val * 255);
    }
  }

  await sharp(out, { raw: { width: w, height: h, channels: 1 } })
    .blur(2.5)
    .webp({ quality: 82 })
    .toFile(outPath);
}

async function processSheetGrid(srcPath, cols, rows, outPaths, maxDim = 260) {
  const meta = await sharp(srcPath).metadata();
  const cw = Math.floor(meta.width / cols);
  const ch = Math.floor(meta.height / rows);
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (idx >= outPaths.length) break;
      await extractCell(
        srcPath,
        { left: c * cw, top: r * ch, width: cw, height: ch },
        outPaths[idx],
        { maxDim }
      );
      idx++;
    }
  }
}

console.log('[art:process] Copying raw masters & extracting 6-case 2.5D art pipeline...');

// 1. Copy hero key art & reaction grid into art-src/raw/
fs.copyFileSync(SOURCES.coverKey, path.join(RAW_DIR, 'cover-keyart.jpg'));
fs.copyFileSync(SOURCES.reactionGrid, path.join(RAW_DIR, 'reaction-2x2.jpg'));
fs.copyFileSync(SOURCES.cast, path.join(RAW_DIR, 'cast-sheet.jpg'));

// 2. Extract Main Cast (3x2): pip_eureka, pip_shocked, pip_sheepish, biscuit_sniff, biscuit_fainted, gus
await processSheetGrid(
  SOURCES.cast,
  3,
  2,
  [
    path.join(PUB, 'shared', 'pip_eureka.webp'),
    path.join(PUB, 'shared', 'pip_shocked.webp'),
    path.join(PUB, 'shared', 'pip_sheepish.webp'),
    path.join(PUB, 'shared', 'biscuit_sniff.webp'),
    path.join(PUB, 'shared', 'biscuit_fainted.webp'),
    path.join(PUB, 'shared', 'gus.webp'),
  ],
  300
);

// 3. Process all 6 cases (Plates + Depth Maps + 12 Props + 8 Actors each!)
for (const [cid, cfg] of Object.entries(SOURCES.cases)) {
  const outDir = path.join(PUB, 'cases', cid);
  fs.mkdirSync(outDir, { recursive: true });
  fs.copyFileSync(cfg.plate, path.join(RAW_DIR, `${cid}_plate.jpg`));
  fs.copyFileSync(cfg.items, path.join(RAW_DIR, `${cid}_items.jpg`));
  fs.copyFileSync(cfg.actors, path.join(RAW_DIR, `${cid}_actors.jpg`));

  // Normalized crisp WebP plate (2560x1440 keeps razor sharpness & ~350-650KB per plate!)
  await sharp(cfg.plate)
    .resize(2560, 1440, { fit: 'cover', kernel: 'lanczos3' })
    .sharpen({ sigma: 0.6 })
    .webp({ quality: 82, effort: 5, smartSubsample: true })
    .toFile(path.join(outDir, 'plate.webp'));

  // 2.5D Depth Map
  await buildDepthMap(cfg.plate, path.join(outDir, 'depth.webp'));

  // Extract 12 Props (4x3)
  const itemPaths = Array.from({ length: 12 }, (_, i) => path.join(outDir, `item_${i}.webp`));
  await processSheetGrid(cfg.items, 4, 3, itemPaths, 240);

  // Extract 8 Actors (4x2)
  const actorPaths = Array.from({ length: 8 }, (_, i) => path.join(outDir, `actor_${i}.webp`));
  await processSheetGrid(cfg.actors, 4, 2, actorPaths, 280);

  const plateSizeKb = Math.round(fs.statSync(path.join(outDir, 'plate.webp')).size / 1024);
  console.log(`[art:process] ${cid}: plate=${plateSizeKb}KB + depth + 12 props + 8 actors`);
}

console.log('[art:process] All 6 cases & main cast processed cleanly!');
