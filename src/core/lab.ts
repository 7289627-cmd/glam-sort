import {
  box3x3,
  buildBoard,
  CELLS,
  clearRuns,
  expandBlasts,
  findRuns,
  hasMove,
  isAdjacent,
  settle,
  SIZE,
  swapCells,
} from './grid';
import type { Charges, Grid, LabAction, LabGoal, LabState, Sfx, SkillId } from './types';

export type LabStep = Readonly<{ lab: LabState; matched: boolean; special: boolean; won: boolean; failed: boolean }>;
export type LabOut = Readonly<{ lab: LabState; spent: SkillId | null; won: boolean; failed: boolean; sfx: Sfx | null }>;
const NOOP = (lab: LabState): LabStep => ({ lab, matched: false, special: false, won: false, failed: false });
export const goalTarget = (g: LabGoal): number => (g.kind === 'collect' ? g.count : g.locks.length);
function countGoal(
  grid: Grid,
  cleared: readonly number[],
  locks: readonly number[],
  goal: LabGoal,
): readonly [number, readonly number[]] {
  if (goal.kind === 'unlock') {
    const next = locks.filter((i) => !cleared.includes(i));
    return [locks.length - next.length, next];
  }
  return [cleared.filter((i) => grid[i]?.kind === 'gem' && grid[i].gem === goal.gem).length, locks];
}
function cascades(lab: LabState, goal: LabGoal, pivots: readonly number[]): readonly [LabState, boolean] {
  let [cur, special] = [lab, false];
  const frames: Grid[] = [];
  for (let step = 0; step < 16; step += 1) {
    const res = clearRuns(cur.grid, step === 0 ? pivots : [], cur.nextId);
    if (res.cleared.length === 0) break;
    special = special || res.hadSpecial;
    const [delta, locks] = countGoal(cur.grid, res.cleared, cur.locks, goal);
    const [settled, seed, nextId] = settle(res.grid, cur.seed, res.nextId);
    frames.push(res.grid, settled);
    cur = { ...cur, grid: settled, locks, got: cur.got + delta, seed, nextId };
  }
  if (!hasMove(cur.grid, cur.locks)) {
    const [fresh, seed, nextId] = buildBoard(cur.seed, cur.locks, cur.nextId);
    frames.push(fresh);
    cur = { ...cur, grid: fresh, seed, nextId };
  }
  return [{ ...cur, frames }, special];
}
const finish = (lab: LabState, goal: LabGoal, special: boolean): LabStep => {
  const won = lab.got >= goalTarget(goal);
  return { lab, matched: true, special, won, failed: !won && lab.movesLeft <= 0 };
};
function applyClear(lab: LabState, goal: LabGoal, cells: readonly number[], spendMove: boolean): LabStep {
  const [cleared] = expandBlasts(lab.grid, cells);
  const [delta, locks] = countGoal(lab.grid, cleared, lab.locks, goal);
  const wiped: Grid = lab.grid.map((t, i) => (cleared.includes(i) ? null : t));
  const [settled, seed, nextId] = settle(wiped, lab.seed, lab.nextId);
  const [next] = cascades(
    {
      ...lab,
      grid: settled,
      locks,
      got: lab.got + delta,
      movesLeft: lab.movesLeft - (spendMove ? 1 : 0),
      seed,
      nextId,
      armed: null,
    },
    goal,
    [],
  );
  return finish({ ...next, frames: [wiped, settled, ...next.frames] }, goal, true);
}
function prismCells(grid: Grid, a: number, b: number): readonly number[] {
  const [ta, tb] = [grid[a], grid[b]];
  if (!ta || !tb) return [];
  if (ta.kind === 'prism' && tb.kind === 'prism') return Array.from({ length: CELLS }, (_, i) => i);
  const o = ta.kind === 'prism' ? tb : ta;
  return [a, b, ...(o.kind === 'gem' ? grid.flatMap((t, i) => (t?.kind === 'gem' && t.gem === o.gem ? [i] : [])) : [])];
}
export function startLab(goal: LabGoal, moves: number, seed: number): readonly [LabState, number] {
  const locks = goal.kind === 'unlock' ? [...goal.locks] : [];
  const [grid, nextSeed, nextId] = buildBoard(seed, locks, 1);
  return [{ grid, locks, movesLeft: moves, got: 0, seed: nextSeed, nextId, frames: [], armed: null }, nextSeed];
}
function swapGem(lab: LabState, goal: LabGoal, a: number, b: number): LabStep {
  const sw = swapCells(lab.grid, a, b);
  if (findRuns(sw).length === 0) return NOOP(lab);
  const [next, special] = cascades({ ...lab, grid: sw, movesLeft: lab.movesLeft - 1, armed: null }, goal, [a, b]);
  return finish(next, goal, special);
}
export function swapLab(lab: LabState, goal: LabGoal, a: number, b: number): LabStep {
  if (!isAdjacent(a, b) || lab.locks.includes(a) || lab.locks.includes(b)) return NOOP(lab);
  const [ta, tb] = [lab.grid[a], lab.grid[b]];
  if (!ta || !tb) return NOOP(lab);
  return ta.kind === 'prism' || tb.kind === 'prism'
    ? applyClear(lab, goal, prismCells(lab.grid, a, b), true)
    : swapGem(lab, goal, a, b);
}
const SKILLS: Readonly<Record<SkillId, (lab: LabState, goal: LabGoal, cell: number) => LabStep>> = {
  loupe: (lab, goal, cell) => {
    const t = lab.grid[cell];
    if (t?.kind !== 'gem') return NOOP(lab);
    const g = lab.grid.map((v, i) => (i === cell ? { ...t, power: 'laserH' as const } : v));
    return finish({ ...lab, grid: g, frames: [g], armed: null }, goal, true);
  },
  uv: (lab, goal, cell) => {
    const g = lab.grid.map((v, i) => (i === cell ? ({ id: lab.nextId, kind: 'prism' } as const) : v));
    return finish({ ...lab, grid: g, nextId: lab.nextId + 1, frames: [g], armed: null }, goal, true);
  },
  hound: (lab, goal, cell) =>
    applyClear(
      lab,
      goal,
      Array.from({ length: SIZE }, (_, c) => Math.floor(cell / SIZE) * SIZE + c),
      false,
    ),
  flash: (lab, goal, cell) => applyClear(lab, goal, box3x3(cell), false),
};
export const aimLabSkill = (lab: LabState, goal: LabGoal, cell: number): LabStep =>
  lab.armed === null || cell < 0 || cell >= CELLS ? NOOP(lab) : SKILLS[lab.armed](lab, goal, cell);
function toOut(r: LabStep, spent: SkillId | null, failSfx: Sfx | null): LabOut {
  if (!r.matched) return { lab: r.lab, spent: null, won: false, failed: false, sfx: failSfx };
  let sfx: Sfx = 'match';
  if (r.won) sfx = 'crack';
  else if (r.special) sfx = 'special';
  return { lab: r.lab, spent, won: r.won, failed: r.failed, sfx };
}
function stepArm(lab: LabState, charges: Charges, skill: SkillId): LabOut {
  const same = lab.armed === skill;
  if (!same && charges[skill] <= 0) return { lab, spent: null, won: false, failed: false, sfx: 'miss' };
  return { lab: { ...lab, armed: same ? null : skill }, spent: null, won: false, failed: false, sfx: 'tap' };
}
export function stepLab(lab: LabState, goal: LabGoal, charges: Charges, a: LabAction): LabOut {
  if (a.kind === 'retry') return { lab, spent: null, won: false, failed: false, sfx: null };
  if (a.kind === 'arm') return stepArm(lab, charges, a.skill);
  if (a.kind === 'swap') return toOut(swapLab(lab, goal, a.a, a.b), null, 'miss');
  if (lab.armed === null || charges[lab.armed] <= 0) return { lab, spent: null, won: false, failed: false, sfx: null };
  return toOut(aimLabSkill(lab, goal, a.cell), lab.armed, null);
}
