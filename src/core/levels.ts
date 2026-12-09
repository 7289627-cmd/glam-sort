import type { Cell, Item, ItemKind, WaveSpec } from './types';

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

// Block Blast "Boost Then Pinch" Endless Wave Curve:
// Wave 1: Breezy 3x3 warm-up (instant dopamine).
// Wave 2: Big 4x4 opens up, forgiving stacks.
// Wave 3+: Progressive variety + deeper stacks + buried 3rd-item "pinch points"
// that stay 100% solvable while creating high-stakes 5-6/7 dock near-misses!
export function waveSpec(wave: number): WaveSpec {
  const w = Math.max(1, Math.floor(wave));
  if (w === 1) return { wave: 1, cols: 3, kinds: 4, triples: 6, pinchRatio: 0 };
  if (w === 2) return { wave: 2, cols: 4, kinds: 6, triples: 8, pinchRatio: 0.25 };
  const kinds = Math.min(ITEM_POOL.length, 6 + (w - 2) * 2);
  const triples = Math.min(24, 8 + (w - 2) * 2);
  const pinchRatio = Math.min(0.84, 0.35 + (w - 3) * 0.14);
  return { wave: w, cols: 4, kinds, triples, pinchRatio };
}

function splitTopAndBuried(
  chosen: readonly ItemKind[],
  spec: WaveSpec,
  seed: number,
): readonly [readonly ItemKind[], readonly ItemKind[], number] {
  const front: ItemKind[] = [];
  const buried: ItemKind[] = [];
  let s = seed;
  for (let i = 0; i < spec.triples; i += 1) {
    const k = chosen[i % chosen.length] ?? 'latte';
    const [r, ns] = nextRand(s);
    s = ns;
    if (r < spec.pinchRatio) {
      // Pinch triple: 2 tempting copies near top, 3rd copy buried deeper under decoys!
      front.push(k, k);
      buried.push(k);
    } else {
      front.push(k, k, k);
    }
  }
  const [shufFront, s1] = shuffleWithSeed(front, s);
  const [shufBuried, s2] = shuffleWithSeed(buried, s1);
  return [shufFront, shufBuried, s2];
}

function pullGuidedLattes(list: ItemKind[], stacks: Item[][]): number {
  let uid = 1;
  let pulled = 0;
  for (let i = list.length - 1; i >= 0 && pulled < 3; i -= 1) {
    if (list[i] === 'latte') {
      list.splice(i, 1);
      stacks[pulled]?.push({ uid: uid++, kind: 'latte' });
      pulled += 1;
    }
  }
  return uid;
}

function placeIntoCells(
  kinds: readonly ItemKind[],
  cellCount: number,
  guideLatte: boolean,
): readonly [readonly Cell[], number] {
  const stacks: Item[][] = Array.from({ length: cellCount }, () => []);
  const list = [...kinds];
  let uid = guideLatte ? pullGuidedLattes(list, stacks) : 1;
  for (let i = 0; i < list.length; i += 1) {
    const kind = list[i];
    if (kind !== undefined) stacks[i % cellCount]?.push({ uid: uid++, kind });
  }
  return [stacks.map((stack, id) => ({ id, stack })), uid];
}

export function buildBoard(spec: WaveSpec, seed: number): readonly [readonly Cell[], number, number] {
  const pool =
    spec.wave === 1 ? ITEM_POOL.slice(0, spec.kinds) : shuffleWithSeed(ITEM_POOL, seed)[0].slice(0, spec.kinds);
  const [front, buried, s1] = splitTopAndBuried(pool, spec, seed ^ 0x9e3779b9);
  // Front items fill upper stack positions first; buried pinch items settle deeper below them!
  const ordered = [...front, ...buried];
  const [cells, nextUid] = placeIntoCells(ordered, spec.cols * spec.cols, spec.wave === 1);
  return [cells, s1, nextUid];
}

export const allItems = (cells: readonly Cell[]): readonly Item[] => cells.flatMap((c) => c.stack);
