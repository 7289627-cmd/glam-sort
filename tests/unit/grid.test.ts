import { expect, test } from 'vitest';
import { buildBoard, CELLS, clearRuns, findRuns, hasMove, settle } from '../../src/core/grid';
import { aimLabSkill, startLab, swapLab } from '../../src/core/lab';
import type { Gem, Grid, Tile } from '../../src/core/types';

function makeGrid(rows: readonly string[]): Grid {
  const map: Readonly<Record<string, Gem>> = { k: 'key', v: 'vial', l: 'lens', s: 'seal', f: 'file', b: 'badge' };
  const out: Tile[] = [];
  let id = 1;
  for (const row of rows) {
    for (const ch of row) {
      if (ch === 'P') out.push({ id: id++, kind: 'prism' });
      else out.push({ id: id++, kind: 'gem', gem: map[ch] ?? 'key', power: 'none' });
    }
  }
  return out;
}

test('buildBoard generates 49 tiles with zero initial runs and at least one valid move', () => {
  const [g] = buildBoard(1337, [], 1);
  expect(g.length).toBe(CELLS);
  expect(findRuns(g)).toEqual([]);
  expect(hasMove(g, [])).toBe(true);
});

test('clearRuns spawns Line Laser on 4-match, Bomb on L/T, and Prism on 5-match', () => {
  const g4 = makeGrid(['kkkkvls', 'lsfbvkl', 'vlsfbkv', 'kvlsfbk', 'fkvlsfb', 'bfkvlsf', 'sbfkvls']);
  const r4 = clearRuns(g4, [1], 100);
  expect(r4.grid[1]).toEqual({ id: 100, kind: 'gem', gem: 'key', power: 'laserH' });

  const g5 = makeGrid(['vvvvvls', 'lsfbvkl', 'klsfbkv', 'kvlsfbk', 'fkvlsfb', 'bfkvlsf', 'sbfkvls']);
  const r5 = clearRuns(g5, [2], 200);
  expect(r5.grid[2]).toEqual({ id: 200, kind: 'prism' });

  const gT = makeGrid(['kkkvlsf', 'ksfbvkl', 'klsfbkv', 'fvlsfbk', 'bkvlsfb', 'sfkvlsf', 'lbfkvls']);
  const rT = clearRuns(gT, [0], 300);
  expect(rT.grid[0]).toEqual({ id: 300, kind: 'gem', gem: 'key', power: 'bomb' });
});

test('settle is deterministic for identical seeds', () => {
  const g: Grid = Array.from({ length: CELLS }, () => null);
  const [a] = settle(g, 99, 1);
  const [b] = settle(g, 99, 1);
  expect(a).toEqual(b);
});

test('swapLab rejects non-matching swap without spending moves, and resolves prism swaps', () => {
  const [lab0] = startLab({ kind: 'collect', gem: 'vial', count: 5 }, 10, 777);
  const bad = swapLab(lab0, { kind: 'collect', gem: 'vial', count: 5 }, 0, 2);
  expect(bad.matched).toBe(false);
  expect(bad.lab.movesLeft).toBe(10);

  const armed = aimLabSkill({ ...lab0, armed: 'uv' }, { kind: 'collect', gem: 'vial', count: 5 }, 0);
  expect(armed.lab.grid[0]?.kind).toBe('prism');
  const cleared = swapLab(armed.lab, { kind: 'collect', gem: 'vial', count: 5 }, 0, 1);
  expect(cleared.matched).toBe(true);
  expect(cleared.lab.movesLeft).toBe(9);
  expect(cleared.lab.frames.length).toBeGreaterThan(0);
});
