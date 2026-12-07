import { buildBoard, CELLS, clearRuns, expandBlasts, findRuns, hasMove, isAdjacent, settle, SIZE } from './grid';
import type { Charges, Grid, LabAction, LabGoal, LabState, Sfx, SkillId, Tile } from './types';

export type LabStep = Readonly<{ lab: LabState; matched: boolean; special: boolean; won: boolean; failed: boolean }>;

const NOOP = (lab: LabState): LabStep => ({ lab, matched: false, special: false, won: false, failed: false });

function countGoal(
  grid: Grid,
  cleared: readonly number[],
  locks: readonly number[],
  goal: LabGoal,
): readonly [got: number, locks: readonly number[]] {
  if (goal.kind === 'unlock') {
    const nextLocks = locks.filter((idx) => !cleared.includes(idx));
    return [locks.length - nextLocks.length, nextLocks];
  }
  let hits = 0;
  for (const idx of cleared) {
    const t = grid[idx];
    if (t?.kind === 'gem' && t.gem === goal.gem) hits += 1;
  }
  return [hits, locks];
}

function resolveCascades(
  lab: LabState,
  goal: LabGoal,
  pivots: readonly number[],
): readonly [lab: LabState, special: boolean] {
  let cur = lab;
  let special = false;
  const frames: Grid[] = [];
  for (let step = 0; step < 16; step += 1) {
    const res = clearRuns(cur.grid, step === 0 ? pivots : [], cur.nextId);
    if (res.cleared.length === 0) break;
    special = special || res.hadSpecial;
    const [delta, nextLocks] = countGoal(cur.grid, res.cleared, cur.locks, goal);
    frames.push(res.grid);
    const [settled, seed, nextId] = settle(res.grid, cur.seed, res.nextId);
    frames.push(settled);
    cur = { ...cur, grid: settled, locks: nextLocks, got: cur.got + delta, seed, nextId };
  }
  if (!hasMove(cur.grid, cur.locks)) {
    const [fresh, seed, nextId] = buildBoard(cur.seed, cur.locks, cur.nextId);
    frames.push(fresh);
    cur = { ...cur, grid: fresh, seed, nextId };
  }
  return [{ ...cur, frames }, special];
}

function gemCells(grid: Grid, target: Tile): readonly number[] {
  if (target.kind !== 'gem') return [];
  const out: number[] = [];
  for (let i = 0; i < CELLS; i += 1) {
    const t = grid[i];
    if (t?.kind === 'gem' && t.gem === target.gem) out.push(i);
  }
  return out;
}

function prismCells(grid: Grid, a: number, b: number): readonly number[] {
  const ta = grid[a];
  const tb = grid[b];
  if (!ta || !tb) return [];
  if (ta.kind === 'prism' && tb.kind === 'prism') return Array.from({ length: CELLS }, (_, i) => i);
  const other = ta.kind === 'prism' ? tb : ta;
  return [a, b, ...gemCells(grid, other)];
}

export function goalTarget(goal: LabGoal): number {
  return goal.kind === 'collect' ? goal.count : goal.locks.length;
}

export function startLab(goal: LabGoal, moves: number, seed: number): readonly [lab: LabState, seed: number] {
  const locks = goal.kind === 'unlock' ? [...goal.locks] : [];
  const [grid, nextSeed, nextId] = buildBoard(seed, locks, 1);
  return [{ grid, locks, movesLeft: moves, got: 0, seed: nextSeed, nextId, frames: [], armed: null }, nextSeed];
}

function finishMove(lab: LabState, goal: LabGoal, special: boolean): LabStep {
  const won = lab.got >= goalTarget(goal);
  return { lab, matched: true, special, won, failed: !won && lab.movesLeft <= 0 };
}

function applyClear(lab: LabState, goal: LabGoal, cells: readonly number[], spendMove: boolean): LabStep {
  const [cleared] = expandBlasts(lab.grid, cells);
  const [delta, nextLocks] = countGoal(lab.grid, cleared, lab.locks, goal);
  const wiped: (Tile | null)[] = [...lab.grid];
  for (const idx of cleared) wiped[idx] = null;
  const [settled, seed, nextId] = settle(wiped, lab.seed, lab.nextId);
  const base: LabState = {
    ...lab,
    grid: settled,
    locks: nextLocks,
    got: lab.got + delta,
    movesLeft: spendMove ? lab.movesLeft - 1 : lab.movesLeft,
    seed,
    nextId,
    armed: null,
  };
  const [cascaded] = resolveCascades(base, goal, []);
  return finishMove({ ...cascaded, frames: [wiped, settled, ...cascaded.frames] }, goal, true);
}

function swapRegular(lab: LabState, goal: LabGoal, a: number, b: number): LabStep {
  const ta = lab.grid[a];
  const tb = lab.grid[b];
  if (!ta || !tb) return NOOP(lab);
  const swapped: (Tile | null)[] = [...lab.grid];
  swapped[a] = tb;
  swapped[b] = ta;
  if (findRuns(swapped).length === 0) return NOOP(lab);
  const [next, special] = resolveCascades({ ...lab, grid: swapped, movesLeft: lab.movesLeft - 1, armed: null }, goal, [
    a,
    b,
  ]);
  return finishMove(next, goal, special);
}

export function swapLab(lab: LabState, goal: LabGoal, a: number, b: number): LabStep {
  if (!isAdjacent(a, b) || lab.locks.includes(a) || lab.locks.includes(b)) return NOOP(lab);
  const ta = lab.grid[a];
  const tb = lab.grid[b];
  if (!ta || !tb) return NOOP(lab);
  if (ta.kind === 'prism' || tb.kind === 'prism') return applyClear(lab, goal, prismCells(lab.grid, a, b), true);
  return swapRegular(lab, goal, a, b);
}

const LAB_SKILLS: Readonly<Record<SkillId, (lab: LabState, goal: LabGoal, cell: number) => LabStep>> = {
  loupe: (lab, goal, cell) => {
    const t = lab.grid[cell];
    if (t?.kind !== 'gem') return NOOP(lab);
    const next = [...lab.grid];
    next[cell] = { ...t, power: 'laserH' };
    return finishMove({ ...lab, grid: next, frames: [next], armed: null }, goal, true);
  },
  uv: (lab, goal, cell) => {
    const next = [...lab.grid];
    next[cell] = { id: lab.nextId, kind: 'prism' };
    return finishMove({ ...lab, grid: next, nextId: lab.nextId + 1, frames: [next], armed: null }, goal, true);
  },
  hound: (lab, goal, cell) => {
    const row = Math.floor(cell / SIZE);
    return applyClear(
      lab,
      goal,
      Array.from({ length: SIZE }, (_, c) => row * SIZE + c),
      false,
    );
  },
  flash: (lab, goal, cell) => {
    const r = Math.floor(cell / SIZE);
    const c = cell % SIZE;
    const blast: number[] = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (r + dr >= 0 && r + dr < SIZE && c + dc >= 0 && c + dc < SIZE) blast.push((r + dr) * SIZE + c + dc);
      }
    }
    return applyClear(lab, goal, blast, false);
  },
};

export function aimLabSkill(lab: LabState, goal: LabGoal, cell: number): LabStep {
  if (lab.armed === null || cell < 0 || cell >= CELLS) return NOOP(lab);
  return LAB_SKILLS[lab.armed](lab, goal, cell);
}

export type LabOut = Readonly<{ lab: LabState; spent: SkillId | null; won: boolean; failed: boolean; sfx: Sfx | null }>;

function labSfx(res: LabStep): Sfx {
  if (res.won) return 'crack';
  return res.special ? 'special' : 'match';
}

function stepArm(lab: LabState, charges: Charges, skill: SkillId): LabOut {
  const same = lab.armed === skill;
  if (!same && charges[skill] <= 0) return { lab, spent: null, won: false, failed: false, sfx: 'miss' };
  return { lab: { ...lab, armed: same ? null : skill }, spent: null, won: false, failed: false, sfx: 'tap' };
}

function stepAim(lab: LabState, goal: LabGoal, charges: Charges, cell: number): LabOut {
  if (lab.armed === null || charges[lab.armed] <= 0) return { lab, spent: null, won: false, failed: false, sfx: null };
  const res = aimLabSkill(lab, goal, cell);
  if (!res.matched) return { lab, spent: null, won: false, failed: false, sfx: null };
  return { lab: res.lab, spent: lab.armed, won: res.won, failed: res.failed, sfx: res.won ? 'crack' : 'special' };
}

export function stepLab(lab: LabState, goal: LabGoal, charges: Charges, a: LabAction): LabOut {
  switch (a.kind) {
    case 'retry':
      return { lab, spent: null, won: false, failed: false, sfx: null };
    case 'arm':
      return stepArm(lab, charges, a.skill);
    case 'swap': {
      const res = swapLab(lab, goal, a.a, a.b);
      if (!res.matched) return { lab, spent: null, won: false, failed: false, sfx: 'miss' };
      return { lab: res.lab, spent: null, won: res.won, failed: res.failed, sfx: labSfx(res) };
    }
    case 'aim':
      return stepAim(lab, goal, charges, a.cell);
  }
}
