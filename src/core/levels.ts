import { ITEMS } from './types';
import type { Cell, ItemKind, LevelSpec, SlotItem } from './types';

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

export const SAGA_STAGES: readonly LevelSpec[] = [
  { level: 1, name: 'Vanity Corner', cols: 3, rows: 3, kinds: 5, triples: 6, unlockItem: 'latte' },
  { level: 2, name: 'Latte Lounge', cols: 4, rows: 4, kinds: 6, triples: 10, unlockItem: 'sunglasses' },
  { level: 3, name: 'Lipstick Alley', cols: 4, rows: 4, kinds: 7, triples: 12, unlockItem: 'ring' },
  { level: 4, name: 'Perfume Pavilion', cols: 4, rows: 4, kinds: 8, triples: 13, unlockItem: 'camera' },
  { level: 5, name: 'Macaron Terrace', cols: 4, rows: 4, kinds: 9, triples: 14, chest: true, unlockItem: 'macaron' },
  { level: 6, name: 'Velvet Runway', cols: 4, rows: 4, kinds: 10, triples: 15, unlockItem: 'crown' },
  { level: 7, name: 'Diamond Vault', cols: 4, rows: 4, kinds: 11, triples: 16, unlockItem: 'headphones' },
  { level: 8, name: 'Rosewood Salon', cols: 4, rows: 4, kinds: 12, triples: 17, unlockItem: 'cupcake' },
  { level: 9, name: 'Champagne Suite', cols: 4, rows: 4, kinds: 14, triples: 18, unlockItem: 'key' },
  { level: 10, name: 'Crown Gallery', cols: 4, rows: 4, kinds: 15, triples: 19, chest: true, unlockItem: 'heel' },
  { level: 11, name: 'Starlight Gala', cols: 4, rows: 4, kinds: 16, triples: 20, unlockItem: 'bear' },
  { level: 12, name: 'Royal Penthouse', cols: 4, rows: 4, kinds: 18, triples: 21, chest: true, unlockItem: 'potion' },
];

export const DAILY_SPEC: LevelSpec = {
  level: 0,
  name: 'Daily Remix',
  cols: 4,
  rows: 4,
  kinds: 10,
  triples: 14,
};

export function levelSpec(level: number, wave: 1 | 2 | 3 = 1): LevelSpec {
  const base = SAGA_STAGES[level - 1] ?? {
    level,
    name: `VIP Boutique ${level}`,
    cols: 4,
    rows: 4,
    kinds: 18,
    triples: Math.min(24, 19 + (level % 5)),
    chest: level % 5 === 0,
    unlockItem: ITEMS[level % ITEMS.length] ?? 'crown',
  };
  if (wave === 1) return base;
  return {
    ...base,
    kinds: Math.min(ITEMS.length, base.kinds + wave - 1),
    triples: base.triples + (wave - 1) * 2,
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

export function allItems(cells: readonly Cell[]): readonly SlotItem[] {
  return cells.flatMap((c) => c.stack);
}

function fixLevel1Tutorial(cells: readonly Cell[]): readonly Cell[] {
  const flat = allItems(cells);
  const lattes = flat.filter((x) => x.kind === 'latte').slice(0, 3);
  const rest = flat.filter((x) => !lattes.some((l) => l.uid === x.uid));
  if (lattes.length < 3) return cells;
  const stacks: SlotItem[][] = cells.map((_, i) => {
    const first = i < 3 ? lattes[i] : rest.shift();
    return first ? [first] : [];
  });
  let idx = 0;
  for (const item of rest) {
    stacks[idx % cells.length]?.push(item);
    idx += 1;
  }
  return cells.map((c, i) => ({ ...c, stack: stacks[i] ?? [] }));
}

export function buildBoard(
  spec: LevelSpec,
  seed: number,
  wave: 1 | 2 | 3 = 1,
): readonly [readonly Cell[], number, number] {
  const count = spec.cols * spec.rows;
  const [pool, s1] = buildPool(spec, wave, seed);
  const stacks: SlotItem[][] = Array.from({ length: count }, () => []);
  pool.forEach((kind, i) => {
    stacks[i % count]?.push({ uid: i + 1, kind });
  });
  const base: Cell[] = stacks.map((stack, id) => ({ id, stack }));
  const cells = spec.level === 1 && wave === 1 ? fixLevel1Tutorial(base) : base;
  return [cells, s1, pool.length + 1];
}
