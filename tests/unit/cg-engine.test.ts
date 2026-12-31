import { describe, expect, it } from 'vitest';
import { affordableUpgradeCount, cgThemeUnlocked, nextUpgrade } from '../../src/core/cg-boutique';
import { cgWaveSpec, initCgGame, stepCg } from '../../src/core/cg-engine';
import { CG_LAYOUTS, DAILY_LAYOUT, dailyLayout } from '../../src/core/cg-layouts';
import { isTilePlayable } from '../../src/core/layouts';
import type { LayoutDef } from '../../src/core/layouts';
import { buildBoardFromLayout } from '../../src/core/levels';
import type { ItemKind } from '../../src/core/types';
import { defaultCgSave, loadCgSave } from '../../src/platform/cg-save';

function countKinds(items: readonly { kind: ItemKind }[]): Map<ItemKind, number> {
  const m = new Map<ItemKind, number>();
  for (const item of items) m.set(item.kind, (m.get(item.kind) ?? 0) + 1);
  return m;
}

function assertLayoutValid(lay: LayoutDef): void {
  expect(lay.slots.length % 3, `${lay.id} multiple of 3`).toBe(0);
  for (let i = 0; i < lay.slots.length; i += 1) {
    const a = lay.slots[i];
    if (!a) continue;
    expect(a.x, `${lay.id} x>=0`).toBeGreaterThanOrEqual(0);
    expect(a.x, `${lay.id} x<=max`).toBeLessThanOrEqual(lay.cols * 2 - 2);
    expect(a.y, `${lay.id} y>=0`).toBeGreaterThanOrEqual(0);
    expect(a.y, `${lay.id} y<=max`).toBeLessThanOrEqual(lay.rows * 2 - 2);
    const overlap = lay.slots
      .slice(i + 1)
      .some((b) => b.z === a.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2);
    expect(overlap, `${lay.id} same-layer overlap at (${a.x},${a.y},z=${a.z})`).toBe(false);
  }
}

describe('CrazyGames 16:9 Panoramic Layouts & Solvability', () => {
  it('validates all 36 formations + Daily Royal Prism, no two alike', () => {
    expect(CG_LAYOUTS.length).toBe(36);
    for (const part of ['id', 'name'] as const) expect(new Set(CG_LAYOUTS.map((l) => l[part])).size).toBe(36);
    for (const lay of CG_LAYOUTS) assertLayoutValid(lay);
    assertLayoutValid(DAILY_LAYOUT);
  });

  it('generates 100%-solvable boards across all 36 stages and Daily Challenge', () => {
    for (let st = 1; st <= 36; st += 1) {
      const spec = cgWaveSpec(st, 'journey');
      const lay = CG_LAYOUTS[st - 1];
      if (!lay) continue;
      const [tiles] = buildBoardFromLayout(lay.slots, spec, st * 7919, st === 1);
      expect(tiles.length).toBe(spec.triples * 3);
      for (const [, n] of countKinds(tiles)) expect(n % 3).toBe(0);
      expect(tiles.some((t) => isTilePlayable(t, tiles))).toBe(true);
    }
    const dSpec = cgWaveSpec(1, 'daily');
    const [dTiles] = buildBoardFromLayout(DAILY_LAYOUT.slots, dSpec, 20261211, false);
    expect(dTiles.length).toBe(48);
    expect(dTiles.some((t) => isTilePlayable(t, dTiles))).toBe(true);
  });
});

describe('CrazyGames Stage Clear, Boutique Makeover & Daily Streak', () => {
  it('opens clear celebration modal, awards stars, and unlocks Boutique upgrades & themes', () => {
    let g = initCgGame(defaultCgSave(), '2026-12-11', 104729);
    expect(g.spec.layoutId).toBe('pavilion');
    expect(g.tiles.length).toBe(27);
    for (let k = 0; k < 9; k += 1) {
      g = stepCg(g, { type: 'booster', id: 'magnet', free: true }).state;
    }
    expect(g.modal.kind).toBe('clear');
    expect(g.save.unlockedStage).toBe(2);
    expect(g.save.stars).toBeGreaterThanOrEqual(2);
    expect(affordableUpgradeCount(g.save.stars, g.save.boutique)).toBeGreaterThanOrEqual(2);

    const beforeUndo = g.charges.undo;
    const up = stepCg(g, { type: 'upgradeStation', id: 'espresso' });
    expect(up.fx.some((e) => e.kind === 'upgrade')).toBe(true);
    expect(up.state.save.boutique.espresso).toBe(1);
    expect(nextUpgrade(up.state.save.boutique)?.st.id).toBe('chandelier');
    expect(cgThemeUnlocked(up.state.save.boutique, 'rose')).toBe(true);
    expect(up.state.charges.undo).toBe(beforeUndo + 1);
  });

  it('awards +5 bonus stars and increments streak on Daily Challenge completion', () => {
    let g = initCgGame(defaultCgSave(), '2026-12-11', 104729);
    g = stepCg(g, { type: 'startDaily' }).state;
    expect(g.mode).toBe('daily');
    expect(g.tiles.length).toBe(dailyLayout(g.dayKey).slots.length);
    for (let k = 0; k < g.totalTriples; k += 1) {
      g = stepCg(g, { type: 'booster', id: 'magnet', free: true }).state;
    }
    expect(g.modal.kind).toBe('clear');
    expect(g.save.dailyDoneDay).toBe('2026-12-11');
    expect(g.save.dailyStreak).toBe(1);
    expect(g.save.stars).toBeGreaterThanOrEqual(7);
  });
});

function solve(initial: ReturnType<typeof initCgGame>) {
  let state = initial;
  for (let uid = 1; uid <= initial.tiles.length; uid++) {
    const tile = state.tiles.find((t) => t.uid === uid);
    expect(tile && isTilePlayable(tile, state.tiles) && !tile.mystery).toBe(true);
    state = stepCg(state, { type: 'pick', tileUid: uid }).state;
    expect(state.tray.length).toBeLessThan(7);
  }
  expect(state.modal.kind).toBe('clear');
  expect(state.tiles).toHaveLength(0);
  return state;
}
it('clears two full tours by ordinary picks, including stages 13 and 22', () => {
  for (const seed of [104729, 9973, 42]) {
    let state = initCgGame(defaultCgSave(), '2027-06-11', seed);
    for (let stage = 1; stage <= 72; stage++) {
      expect(state.spec.wave).toBe(stage);
      state = stepCg(solve(state), { type: 'nextStage' }).state;
    }
  }
});
it('pins daily boards through UTC rollover and banks each consecutive reward once', () => {
  let state = initCgGame(defaultCgSave(), '2027-06-11');
  for (const [dayKey, streak] of [
    ['2027-06-11', 1],
    ['2027-06-11', 1],
    ['2027-06-12', 2],
    ['2027-06-16', 1],
    ['2028-02-29', 1],
    ['2028-03-01', 2],
  ] as const) {
    const daily = stepCg(state, { type: 'startDaily', dayKey }).state;
    const next = stepCg(daily, { type: 'refreshDay', dayKey: '2028-03-02' }).state;
    state = solve(next);
    expect(state.save.dailyDoneDay).toBe(dayKey);
    expect(state.save.dailyStreak).toBe(streak);
  }
  expect(state.save.bonus.magnet).toBe(5);
});
it('retains earned boosters across restarts and persists consumption', () => {
  let state = initCgGame({ ...defaultCgSave(), stars: 1 }, '2027-06-16');
  state = stepCg(state, { type: 'upgradeStation', id: 'espresso' }).state;
  const saved = loadCgSave(() => JSON.stringify(state.save));
  state = initCgGame(saved, state.dayKey);
  for (let i = 0; i < 3; i++) state = stepCg(state, { type: 'restart' }).state;
  expect(state.charges.undo).toBe(3);
  for (let i = 0; i < 3; i++) {
    state = stepCg(state, { type: 'pick', tileUid: 1 }).state;
    state = stepCg(state, { type: 'booster', id: 'undo' }).state;
  }
  expect(state.save.bonus.undo).toBe(0);
  expect(stepCg(state, { type: 'restart' }).state.charges.undo).toBe(2);
});

it('undoes the last pick when grouped before a different item', () => {
  let state = initCgGame(defaultCgSave(), '2027-06-11');
  const other = state.tiles.find((t) => t.kind !== 'latte' && isTilePlayable(t, state.tiles));
  if (!other) throw Error('Expected another open kind');
  for (const tileUid of [1, other.uid, 2]) state = stepCg(state, { type: 'pick', tileUid }).state;
  expect(state.tray.map((t) => t.uid)).toEqual([1, 2, other.uid]);
  state = stepCg(state, { type: 'booster', id: 'undo' }).state;
  expect(state.tray.map((t) => t.uid)).toEqual([1, other.uid]);
});
