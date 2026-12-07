import { rand } from './daily';
import type { Gem, Grid, Power, Tile } from './types';

export const SIZE = 7;
export const CELLS = 49;
export const GEMS: readonly Gem[] = ['key', 'vial', 'lens', 'seal', 'file', 'badge'];
type Run = Readonly<{ cells: readonly number[]; dir: 'h' | 'v'; gem: Gem }>;
const gemAt = (grid: Grid, i: number): Gem | null => {
  const t = grid[i];
  return t?.kind === 'gem' ? t.gem : null;
};
function scanLine(grid: Grid, start: number, step: number, dir: 'h' | 'v'): Run[] {
  const out: Run[] = [];
  let [run, cur]: [number[], Gem | null] = [[], null];
  for (let i = 0; i <= SIZE; i += 1) {
    const idx = start + i * step;
    const g = i < SIZE ? gemAt(grid, idx) : null;
    if (g !== null && g === cur) {
      run.push(idx);
      continue;
    }
    if (cur !== null && run.length >= 3) out.push({ cells: run, dir, gem: cur });
    [cur, run] = [g, g === null ? [] : [idx]];
  }
  return out;
}
export const findRuns = (g: Grid): readonly Run[] =>
  Array.from({ length: SIZE }, (_, i) => [...scanLine(g, i * SIZE, 1, 'h'), ...scanLine(g, i, SIZE, 'v')]).flat();
export const box3x3 = (idx: number): readonly number[] => {
  const [r, c] = [Math.floor(idx / SIZE), idx % SIZE];
  return [-1, 0, 1].flatMap((dr) =>
    [-1, 0, 1].flatMap((dc) =>
      r + dr >= 0 && r + dr < SIZE && c + dc >= 0 && c + dc < SIZE ? [(r + dr) * SIZE + c + dc] : [],
    ),
  );
};
function blastOf(i: number, p: Power): readonly number[] {
  if (p === 'laserH') return Array.from({ length: SIZE }, (_, k) => Math.floor(i / SIZE) * SIZE + k);
  if (p === 'laserV') return Array.from({ length: SIZE }, (_, k) => k * SIZE + (i % SIZE));
  return p === 'bomb' ? box3x3(i) : [];
}
function pushUnique(cleared: number[], q: number[], cells: readonly number[]): void {
  for (const n of cells) {
    if (cleared.includes(n)) continue;
    cleared.push(n);
    q.push(n);
  }
}

export function expandBlasts(grid: Grid, initial: readonly number[]): readonly [readonly number[], boolean] {
  const cleared = [...new Set(initial)];
  const q = [...cleared];
  let hit = false;
  while (q.length > 0) {
    const i = q.shift();
    const t = i === undefined ? null : grid[i];
    if (i === undefined || t?.kind !== 'gem' || t.power === 'none') continue;
    hit = true;
    pushUnique(cleared, q, blastOf(i, t.power));
  }
  return [cleared, hit];
}
function spawnFor(
  r: Run,
  counts: ReadonlyMap<number, number>,
  pivots: readonly number[],
  id: number,
): readonly [number, Tile] | null {
  const cross = r.cells.find((c) => (counts.get(c) ?? 0) > 1);
  const pivot = pivots.find((p) => r.cells.includes(p)) ?? r.cells[Math.floor(r.cells.length / 2)];
  if (pivot === undefined) return null;
  if (r.cells.length >= 5) return [pivot, { id, kind: 'prism' }];
  if (cross !== undefined) return [cross, { id, kind: 'gem', gem: r.gem, power: 'bomb' }];
  return r.cells.length === 4
    ? [pivot, { id, kind: 'gem', gem: r.gem, power: r.dir === 'h' ? 'laserH' : 'laserV' }]
    : null;
}
function collectSpawns(
  runs: readonly Run[],
  pivots: readonly number[],
  nextId: number,
): readonly [Map<number, Tile>, number] {
  const counts = new Map<number, number>();
  for (const r of runs) for (const c of r.cells) counts.set(c, (counts.get(c) ?? 0) + 1);
  const spawns = new Map<number, Tile>();
  let id = nextId;
  for (const r of runs) {
    const sp = spawnFor(r, counts, pivots, id);
    if (sp && !spawns.has(sp[0])) {
      spawns.set(sp[0], sp[1]);
      id += 1;
    }
  }
  return [spawns, id];
}
export function clearRuns(
  grid: Grid,
  pivots: readonly number[],
  nextId: number,
): Readonly<{ grid: Grid; cleared: readonly number[]; nextId: number; hadSpecial: boolean }> {
  const runs = findRuns(grid);
  if (runs.length === 0) return { grid, cleared: [], nextId, hadSpecial: false };
  const [cleared, hit] = expandBlasts(
    grid,
    runs.flatMap((r) => r.cells),
  );
  const [spawns, id] = collectSpawns(runs, pivots, nextId);
  return {
    grid: grid.map((t, i) => spawns.get(i) ?? (cleared.includes(i) ? null : t)),
    cleared,
    nextId: id,
    hadSpecial: hit || id > nextId,
  };
}
export function settle(grid: Grid, seed: number, nextId: number): readonly [Grid, number, number] {
  const out: (Tile | null)[] = Array.from({ length: CELLS }, () => null);
  let [s, id] = [seed, nextId];
  for (let c = 0; c < SIZE; c += 1) {
    let w = SIZE - 1;
    for (let r = SIZE - 1; r >= 0; r -= 1) if (grid[r * SIZE + c]) out[w-- * SIZE + c] = grid[r * SIZE + c] ?? null;
    while (w >= 0) {
      const [val, ns] = rand(s);
      s = ns;
      out[w-- * SIZE + c] = { id: id++, kind: 'gem', gem: GEMS[Math.floor(val * GEMS.length)] ?? 'key', power: 'none' };
    }
  }
  return [out, s, id];
}
export const isAdjacent = (a: number, b: number): boolean =>
  Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) + Math.abs((a % SIZE) - (b % SIZE)) === 1;
export function swapCells(g: Grid, a: number, b: number): Grid {
  const out = [...g];
  [out[a], out[b]] = [g[b] ?? null, g[a] ?? null];
  return out;
}
function canPair(grid: Grid, locks: readonly number[], a: number, b: number): boolean {
  if (locks.includes(a) || locks.includes(b)) return false;
  const [ta, tb] = [grid[a], grid[b]];
  if (!ta || !tb) return false;
  return ta.kind === 'prism' || tb.kind === 'prism' || findRuns(swapCells(grid, a, b)).length > 0;
}
export const hasMove = (g: Grid, locks: readonly number[]): boolean =>
  g.some(
    (_, i) =>
      (i % SIZE < SIZE - 1 && canPair(g, locks, i, i + 1)) || (i + SIZE < CELLS && canPair(g, locks, i, i + SIZE)),
  );
export function buildBoard(seed: number, locks: readonly number[], nextId: number): readonly [Grid, number, number] {
  let [s, id] = [seed, nextId];
  const empty: Grid = Array.from({ length: CELLS }, () => null);
  for (let k = 0; k < 24; k += 1) {
    const [g, ns, nid] = settle(empty, s, id);
    [s, id] = [ns, nid];
    if (findRuns(g).length === 0 && hasMove(g, locks)) return [g, s, id];
  }
  return settle(empty, s, id);
}
