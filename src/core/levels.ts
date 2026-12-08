import { ITEMS, type Cubby, type ItemKind, type LevelSpec, type Row3, type SlotItem } from './types';

const CHAPTERS: readonly string[] = [
  'Vanity Warm-Up',
  'Boba & Bakery',
  'Ribbon Boutique',
  'Penthouse Closet',
  'Velvet Perfume Bar',
  'VIP Gala Vault',
  'Pop-Star Dressing Room',
  'Secret Clue Shelf',
  'Diamond Lounge',
  'Runway Backstage',
  'Crystal Café',
  'Grand Glam Finale',
];

export function nextRand(seed: number): readonly [number, number] {
  const s = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

export function shuffleArr<T>(items: readonly T[], seed: number): readonly [readonly T[], number] {
  const out = [...items];
  let s = seed;
  for (let i = out.length - 1; i > 0; i -= 1) {
    const [r, ns] = nextRand(s);
    s = ns;
    const j = Math.floor(r * (i + 1));
    const [a, b] = [out[i], out[j]];
    if (a !== undefined && b !== undefined) [out[i], out[j]] = [b, a];
  }
  return [out, s];
}

function lockCount(lv: number): number {
  if (lv >= 7) return 2;
  return lv >= 3 ? 1 : 0;
}

const EARLY: readonly LevelSpec[] = [
  {
    level: 1,
    name: 'Vanity Warm-Up',
    cols: 2,
    rows: 3,
    layers: 2,
    kinds: 5,
    triples: 8,
    locks: 0,
    seconds: 90,
    vip: false,
  },
  {
    level: 2,
    name: 'Boba & Bakery',
    cols: 2,
    rows: 3,
    layers: 2,
    kinds: 7,
    triples: 10,
    locks: 0,
    seconds: 95,
    vip: true,
  },
  {
    level: 3,
    name: 'Ribbon Boutique',
    cols: 2,
    rows: 3,
    layers: 2,
    kinds: 8,
    triples: 11,
    locks: 1,
    seconds: 100,
    vip: true,
  },
];

export function levelSpec(level: number): LevelSpec {
  const lv = Math.max(1, Math.floor(level));
  const early = EARLY[lv - 1];
  if (early) return early;
  const base = CHAPTERS[(lv - 1) % CHAPTERS.length] ?? 'Glam Boutique';
  const layers: 2 | 3 = lv >= 6 ? 3 : 2;
  return {
    level: lv,
    name: lv > 12 ? `${base} ★${lv}` : base,
    cols: 3,
    rows: 3,
    layers,
    kinds: Math.min(ITEMS.length, 7 + lv),
    triples: Math.min(layers === 3 ? 22 : 16, 10 + lv),
    locks: lockCount(lv),
    seconds: Math.max(85, 118 - Math.min(28, lv * 2)),
    vip: true,
  };
}

function buildItemPool(spec: LevelSpec, seed: number): readonly [readonly ItemKind[], number] {
  const [picked, s1] = spec.level === 1 ? [ITEMS.slice(0, spec.kinds), seed] : shuffleArr(ITEMS, seed);
  const active = picked.slice(0, spec.kinds);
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

function cubbyLock(id: number, count: number, locks: number): number {
  if (id < count - locks) return 0;
  return id === count - 1 ? 2 : 1;
}

export function buildBoard(spec: LevelSpec, seed: number): readonly [readonly Cubby[], number, number] {
  const count = spec.cols * spec.rows;
  const [pool, s1] = buildItemPool(spec, seed);
  const [allLayers, uid] = fillLayers(pool, count, spec.layers);
  const raw = allLayers.map((layers, id): Cubby => ({ id, lock: cubbyLock(id, count, spec.locks), layers }));
  return [spec.level === 1 ? fixLevel1Tutorial(raw) : raw, s1, uid];
}

export function pickVip(cubbies: readonly Cubby[], seed: number): readonly [ItemKind | null, number] {
  const counts = new Map<ItemKind, number>();
  for (const it of allItems(cubbies)) counts.set(it.kind, (counts.get(it.kind) ?? 0) + 1);
  const elig = [...counts.entries()].filter(([, n]) => n >= 3).map(([k]) => k);
  if (elig.length === 0) return [null, seed];
  const [r, ns] = nextRand(seed);
  return [elig[Math.floor(r * elig.length)] ?? null, ns];
}
