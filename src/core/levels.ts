import { isPosBlocked, isTileBlocked, layoutForWave } from './layouts';
import type { SlotPos } from './layouts';
import type { ItemKind, Tile, WaveSpec } from './types';

export const ITEM_POOL: readonly ItemKind[] = [
  'latte',
  'lipstick',
  'perfume',
  'handbag',
  'sunglasses',
  'ring',
  'camera',
  'macaron',
  'crown',
  'cupcake',
  'donut',
  'heel',
  'headphones',
  'bear',
  'key',
  'envelope',
  'loupe',
  'potion',
];

export function nextRand(seed: number): readonly [number, number] {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function shuffleWithSeed<T>(arr: readonly T[], seed: number): readonly [readonly T[], number] {
  const out = [...arr];
  let s = seed;
  for (let i = out.length - 1; i > 0; i -= 1) {
    const [r, ns] = nextRand(s);
    s = ns;
    const j = Math.floor(r * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return [out, s];
}

// Escalating architectural 3D puzzle stages:
// Stage 1: Boutique Pyramid (21 tiles, 0 twists — instant gratification)
// Stage 2: Runway Diamond (30 tiles, Mystery ? Velvet Pouches introduced)
// Stage 3: Twin Mirrors (36 tiles, Mystery + Crystal Ice Locks introduced)
// Stage 4+: Grand Crown, Velvet Heart, VIP Showcase — escalating variety & twists
export function waveSpec(wave: number): WaveSpec {
  const w = Math.max(1, Math.floor(wave));
  const layout = layoutForWave(w);
  const triples = Math.floor(layout.slots.length / 3);
  const kinds = w === 1 ? 5 : Math.min(ITEM_POOL.length, 6 + (w - 1) * 2);
  const mysteryCount = w <= 1 ? 0 : Math.min(10, 3 + w);
  const iceCount = w <= 2 ? 0 : Math.min(8, 2 + w);
  return {
    wave: w,
    layoutId: layout.id,
    layoutName: layout.name,
    cols: layout.cols,
    rows: layout.rows,
    kinds,
    triples,
    mysteryCount,
    iceCount,
  };
}

function peelOneOpen(rem: SlotPos[], seed: number): readonly [SlotPos | null, number] {
  const open = rem.filter((p) => !isPosBlocked(p, rem));
  const pool = open.length > 0 ? open : rem;
  if (pool.length === 0) return [null, seed];
  const [r, ns] = nextRand(seed);
  const picked = pool[Math.floor(r * pool.length)] ?? pool[0] ?? null;
  if (picked) {
    const idx = rem.indexOf(picked);
    if (idx >= 0) rem.splice(idx, 1);
  }
  return [picked, ns];
}

function peelWaveOneCrown(rem: SlotPos[], out: Tile[], startUid: number): number {
  let uid = startUid;
  for (let i = rem.length - 1; i >= 0; i -= 1) {
    const p = rem[i];
    if (p?.z === 2) {
      rem.splice(i, 1);
      out.push({ uid: uid++, kind: 'latte', x: p.x, y: p.y, z: p.z, mystery: false, ice: false });
    }
  }
  return uid;
}

function assignTwists(tiles: readonly Tile[], spec: WaveSpec, seed: number): readonly [readonly Tile[], number] {
  const coveredUids = tiles.filter((t) => isTileBlocked(t, tiles)).map((t) => t.uid);
  const [shufCov, s1] = shuffleWithSeed(coveredUids, seed);
  const mysterySet = new Set(shufCov.slice(0, spec.mysteryCount));
  const openCandidates = tiles.filter((t) => !isTileBlocked(t, tiles) && !mysterySet.has(t.uid));
  const maxIce = Math.max(0, Math.min(spec.iceCount, openCandidates.length - 6));
  const [shufOpen, s2] = shuffleWithSeed(
    openCandidates.map((t) => t.uid),
    s1,
  );
  const iceSet = new Set(shufOpen.slice(0, maxIce));
  const decorated = tiles.map((t) => ({
    ...t,
    mystery: mysterySet.has(t.uid),
    ice: iceSet.has(t.uid),
  }));
  return [decorated, s2];
}

function sortRenderOrder(tiles: readonly Tile[]): readonly Tile[] {
  return [...tiles].sort((a, b) => {
    if (a.z !== b.z) return a.z - b.z;
    if (a.y !== b.y) return a.y - b.y;
    if (a.x !== b.x) return a.x - b.x;
    return a.uid - b.uid;
  });
}

// Mathematically 100%-solvable reverse-peel generator:
// Each triple is peeled 3 sequential unblocked slots at a time, guaranteeing at least one valid clear sequence.
export function buildBoardFromLayout(
  layoutSlots: readonly SlotPos[],
  spec: WaveSpec,
  seed: number,
  pinCrownLatte: boolean,
): readonly [readonly Tile[], number, number] {
  const rem = [...layoutSlots];
  const [shuffledPool, s0] = shuffleWithSeed(ITEM_POOL, seed);
  const pool = pinCrownLatte ? ITEM_POOL.slice(0, spec.kinds) : shuffledPool.slice(0, spec.kinds);
  const built: Tile[] = [];
  let uid = pinCrownLatte ? peelWaveOneCrown(rem, built, 1) : 1;
  let s = s0 ^ 0x9e3779b9;
  let kIdx = pinCrownLatte ? 1 : 0;
  while (rem.length >= 3) {
    const kind = pool[kIdx % pool.length] ?? 'latte';
    kIdx += 1;
    for (let j = 0; j < 3; j += 1) {
      const [pos, ns] = peelOneOpen(rem, s);
      s = ns;
      if (pos) built.push({ uid: uid++, kind, x: pos.x, y: pos.y, z: pos.z, mystery: false, ice: false });
    }
  }
  const [decorated, sFinal] = assignTwists(built, spec, s);
  return [sortRenderOrder(decorated), sFinal, uid];
}

export function buildBoard(spec: WaveSpec, seed: number): readonly [readonly Tile[], number, number] {
  const layout = layoutForWave(spec.wave);
  return buildBoardFromLayout(layout.slots, spec, seed, spec.wave === 1);
}
