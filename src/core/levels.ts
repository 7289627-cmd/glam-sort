import { ITEMS } from './types';
import type { Cubby, ItemKind, LevelSpec, Row3, SlotItem } from './types';

export function nextRand(seed: number): readonly [number, number] {
  const s = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return [s / 4294967296, s];
}

export function shuffleArr<T>(arr: readonly T[], seed: number): readonly [readonly T[], number] {
  const out = [...arr];
  let s = seed;
  for (let i = out.length - 1; i > 0; i -= 1) {
    const [r, ns] = nextRand(s);
    s = ns;
    const j = Math.floor(r * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) [out[i], out[j]] = [b, a];
  }
  return [out, s];
}

const LEVELS: readonly LevelSpec[] = [
  { level: 1, cols: 2, rows: 3, layers: 2, kinds: 5, triples: 8 },
  { level: 2, cols: 2, rows: 3, layers: 2, kinds: 6, triples: 10 },
  { level: 3, cols: 3, rows: 3, layers: 2, kinds: 8, triples: 12 },
  { level: 4, cols: 3, rows: 3, layers: 2, kinds: 9, triples: 14 },
  { level: 5, cols: 3, rows: 3, layers: 3, kinds: 10, triples: 16 },
  { level: 6, cols: 3, rows: 3, layers: 3, kinds: 12, triples: 18 },
  { level: 7, cols: 3, rows: 4, layers: 2, kinds: 12, triples: 20 },
  { level: 8, cols: 3, rows: 4, layers: 3, kinds: 14, triples: 22 },
  { level: 9, cols: 3, rows: 4, layers: 3, kinds: 15, triples: 24 },
  { level: 10, cols: 3, rows: 4, layers: 3, kinds: 16, triples: 26 },
  { level: 11, cols: 3, rows: 4, layers: 3, kinds: 17, triples: 28 },
  { level: 12, cols: 3, rows: 4, layers: 3, kinds: 18, triples: 30 },
];

export function levelSpec(level: number, wave: 1 | 2 | 3 = 1): LevelSpec {
  const base = LEVELS[level - 1] ?? {
    level,
    cols: 3,
    rows: 4,
    layers: 3,
    kinds: 18,
    triples: Math.min(34, 28 + (level % 6)),
  };
  if (wave === 1) return base;
  return {
    ...base,
    kinds: Math.min(ITEMS.length, base.kinds + wave - 1),
    triples: Math.min(base.cols * base.rows * base.layers, base.triples + (wave - 1) * 2),
  };
}

function buildPool(spec: LevelSpec, wave: 1 | 2 | 3, seed: number): readonly [readonly ItemKind[], number] {
  const [mixed, s1] = spec.level === 1 && wave === 1 ? [ITEMS, seed] : shuffleArr(ITEMS, seed);
  const active = mixed.slice(0, Math.min(spec.kinds, ITEMS.length));
  const pool: ItemKind[] = [];
  for (let i = 0; i < spec.triples; i += 1) {
    const k = active[i % active.length] ?? 'latte';
    pool.push(k, k, k);
  }
  return shuffleArr(pool, s1);
}

export function allItems(cubbies: readonly Cubby[]): readonly SlotItem[] {
  return cubbies.flatMap((c) => c.layers.flatMap((l) => l.filter((x): x is SlotItem => x !== null)));
}

function fixLevel1Tutorial(cubbies: readonly Cubby[]): readonly Cubby[] {
  const flat = allItems(cubbies);
  const lattes = flat.filter((x) => x.kind === 'latte').slice(0, 3);
  const rest = flat.filter((x) => !lattes.some((l) => l.uid === x.uid));
  if (lattes.length < 3) return cubbies;
  const fronts: Row3[] = cubbies.map((_, ci) => [
    rest.shift() ?? null,
    ci < 3 ? (lattes[ci] ?? null) : (rest.shift() ?? null),
    rest.shift() ?? null,
  ]);
  return cubbies.map((c, ci) => {
    const front = fronts[ci] ?? [null, null, null];
    const back: Row3 = [rest.shift() ?? null, rest.shift() ?? null, rest.shift() ?? null];
    return { ...c, layers: back.some((x) => x !== null) ? [front, back] : [front] };
  });
}

function sliceRow(pool: readonly ItemKind[], offset: number): readonly [Row3, number] {
  const mk = (i: number): SlotItem | null => {
    const k = pool[offset + i];
    return k !== undefined ? { uid: offset + i + 1, kind: k } : null;
  };
  return [[mk(0), mk(1), mk(2)], Math.min(pool.length, offset + 3)];
}

function fillLayers(
  pool: readonly ItemKind[],
  count: number,
  layers: number,
): readonly [readonly (readonly Row3[])[], number] {
  let offset = 0;
  const grid: Row3[][] = Array.from({ length: count }, () => []);
  for (let l = 0; l < layers; l += 1) {
    for (let c = 0; c < count; c += 1) {
      const [row, next] = sliceRow(pool, offset);
      offset = next;
      if (row.some((x) => x !== null)) grid[c]?.push(row);
    }
  }
  return [grid, offset + 1];
}

export function buildBoard(
  spec: LevelSpec,
  seed: number,
  wave: 1 | 2 | 3 = 1,
): readonly [readonly Cubby[], number, number] {
  const count = spec.cols * spec.rows;
  const [pool, s1] = buildPool(spec, wave, seed);
  const [grid, nextUid] = fillLayers(pool, count, spec.layers);
  const base: Cubby[] = grid.map((layers, id) => ({
    id,
    layers: layers.length > 0 ? layers : [[null, null, null]],
  }));
  const cubbies = spec.level === 1 && wave === 1 ? fixLevel1Tutorial(base) : base;
  return [cubbies, s1, nextUid];
}
