import { rand } from './daily';
import type { Gem, Grid, Power, Tile } from './types';

export const SIZE = 7;
export const CELLS = SIZE * SIZE;
export const GEMS: readonly Gem[] = ['key', 'vial', 'lens', 'seal', 'file', 'badge'];

type Run = Readonly<{ cells: readonly number[]; dir: 'h' | 'v'; gem: Gem }>;
type SpecSpawn = Readonly<{ cell: number; tile: Tile }>;
export type ClearStep = Readonly<{ grid: Grid; cleared: readonly number[]; nextId: number; hadSpecial: boolean }>;

const gemOf = (t: Tile | null | undefined): Gem | null => (t?.kind === 'gem' ? t.gem : null);

function scanLine(grid: Grid, start: number, step: number, dir: 'h' | 'v'): Run[] {
  const out: Run[] = [];
  let run: number[] = [];
  let cur: Gem | null = null;
  const flush = (): void => {
    if (cur !== null && run.length >= 3) out.push({ cells: run, dir, gem: cur });
  };
  for (let i = 0; i < SIZE; i += 1) {
    const idx = start + i * step;
    const g = gemOf(grid[idx]);
    if (g !== null && g === cur) {
      run.push(idx);
      continue;
    }
    flush();
    cur = g;
    run = g !== null ? [idx] : [];
  }
  flush();
  return out;
}

export function findRuns(grid: Grid): readonly Run[] {
  const out: Run[] = [];
  for (let r = 0; r < SIZE; r += 1) out.push(...scanLine(grid, r * SIZE, 1, 'h'));
  for (let c = 0; c < SIZE; c += 1) out.push(...scanLine(grid, c, SIZE, 'v'));
  return out;
}

function box3x3(idx: number): readonly number[] {
  const r = Math.floor(idx / SIZE);
  const c = idx % SIZE;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) out.push(nr * SIZE + nc);
    }
  }
  return out;
}

function blastOf(idx: number, power: Power): readonly number[] {
  const r = Math.floor(idx / SIZE);
  const c = idx % SIZE;
  switch (power) {
    case 'none':
      return [];
    case 'laserH':
      return Array.from({ length: SIZE }, (_, k) => r * SIZE + k);
    case 'laserV':
      return Array.from({ length: SIZE }, (_, k) => k * SIZE + c);
    case 'bomb':
      return box3x3(idx);
  }
}

export function expandBlasts(
  grid: Grid,
  initial: readonly number[],
): readonly [cells: readonly number[], hitSpecial: boolean] {
  const cleared = [...new Set(initial)];
  const queue = [...cleared];
  let hitSpecial = false;
  while (queue.length > 0) {
    const idx = queue.shift();
    if (idx === undefined) break;
    const t = grid[idx];
    if (t?.kind !== 'gem' || t.power === 'none') continue;
    hitSpecial = true;
    for (const n of blastOf(idx, t.power)) {
      if (cleared.includes(n)) continue;
      cleared.push(n);
      queue.push(n);
    }
  }
  return [cleared, hitSpecial];
}

function spawnForRun(
  r: Run,
  counts: ReadonlyMap<number, number>,
  pivots: readonly number[],
  id: number,
): SpecSpawn | null {
  const cross = r.cells.find((c) => (counts.get(c) ?? 0) > 1);
  const pivot = pivots.find((p) => r.cells.includes(p)) ?? r.cells[Math.floor(r.cells.length / 2)];
  if (pivot === undefined) return null;
  if (r.cells.length >= 5) return { cell: pivot, tile: { id, kind: 'prism' } };
  if (cross !== undefined) return { cell: cross, tile: { id, kind: 'gem', gem: r.gem, power: 'bomb' } };
  if (r.cells.length === 4) {
    const power: Power = r.dir === 'h' ? 'laserH' : 'laserV';
    return { cell: pivot, tile: { id, kind: 'gem', gem: r.gem, power } };
  }
  return null;
}

function pickSpawns(
  runs: readonly Run[],
  pivots: readonly number[],
  nextId: number,
): readonly [spawns: readonly SpecSpawn[], nextId: number] {
  const counts = new Map<number, number>();
  for (const r of runs) for (const c of r.cells) counts.set(c, (counts.get(c) ?? 0) + 1);
  const spawns: SpecSpawn[] = [];
  let id = nextId;
  for (const r of runs) {
    const sp = spawnForRun(r, counts, pivots, id);
    if (!sp || spawns.some((x) => x.cell === sp.cell)) continue;
    spawns.push(sp);
    id += 1;
  }
  return [spawns, id];
}

export function clearRuns(grid: Grid, pivots: readonly number[], nextId: number): ClearStep {
  const runs = findRuns(grid);
  if (runs.length === 0) return { grid, cleared: [], nextId, hadSpecial: false };
  const [spawns, id] = pickSpawns(runs, pivots, nextId);
  const [cleared, hitSpecial] = expandBlasts(
    grid,
    runs.flatMap((r) => r.cells),
  );
  const next: (Tile | null)[] = [...grid];
  for (const idx of cleared) next[idx] = null;
  for (const sp of spawns) next[sp.cell] = sp.tile;
  return { grid: next, cleared, nextId: id, hadSpecial: hitSpecial || spawns.length > 0 };
}

export function settle(grid: Grid, seed: number, nextId: number): readonly [grid: Grid, seed: number, nextId: number] {
  const out: (Tile | null)[] = Array.from({ length: CELLS }, () => null);
  let s = seed;
  let id = nextId;
  for (let c = 0; c < SIZE; c += 1) {
    let write = SIZE - 1;
    for (let r = SIZE - 1; r >= 0; r -= 1) {
      const t = grid[r * SIZE + c];
      if (t !== null && t !== undefined) out[write-- * SIZE + c] = t;
    }
    while (write >= 0) {
      const [val, ns] = rand(s);
      s = ns;
      const gem = GEMS[Math.floor(val * GEMS.length)] ?? 'key';
      out[write-- * SIZE + c] = { id: id++, kind: 'gem', gem, power: 'none' };
    }
  }
  return [out, s, id];
}

function swapPair(grid: Grid, a: number, b: number): Grid {
  const out = [...grid];
  out[a] = grid[b] ?? null;
  out[b] = grid[a] ?? null;
  return out;
}

export function isAdjacent(a: number, b: number): boolean {
  const dr = Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE));
  const dc = Math.abs((a % SIZE) - (b % SIZE));
  return dr + dc === 1;
}

function canPairMatch(grid: Grid, locks: readonly number[], a: number, b: number): boolean {
  if (locks.includes(a) || locks.includes(b)) return false;
  const ta = grid[a];
  const tb = grid[b];
  if (!ta || !tb) return false;
  if (ta.kind === 'prism' || tb.kind === 'prism') return true;
  return findRuns(swapPair(grid, a, b)).length > 0;
}

export function hasMove(grid: Grid, locks: readonly number[]): boolean {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const i = r * SIZE + c;
      if (c + 1 < SIZE && canPairMatch(grid, locks, i, i + 1)) return true;
      if (r + 1 < SIZE && canPairMatch(grid, locks, i, i + SIZE)) return true;
    }
  }
  return false;
}

export function buildBoard(
  seed: number,
  locks: readonly number[],
  nextId: number,
): readonly [grid: Grid, seed: number, nextId: number] {
  let s = seed;
  let id = nextId;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const empty: Grid = Array.from({ length: CELLS }, () => null);
    const [g, ns, nid] = settle(empty, s, id);
    s = ns;
    id = nid;
    if (findRuns(g).length === 0 && hasMove(g, locks)) return [g, s, id];
  }
  const empty: Grid = Array.from({ length: CELLS }, () => null);
  return settle(empty, s, id);
}
