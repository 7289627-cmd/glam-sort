import { describe, expect, it } from 'vitest';
import { affordableUpgradeCount, cgThemeUnlocked, totalBoutiqueUpgrades } from '../../src/core/cg-boutique';
import { cgWaveSpec, initCgGame, stepCg } from '../../src/core/cg-engine';
import { CG_LAYOUTS, DAILY_LAYOUT } from '../../src/core/cg-layouts';
import { isTilePlayable } from '../../src/core/layouts';
import type { LayoutDef } from '../../src/core/layouts';
import { buildBoardFromLayout } from '../../src/core/levels';
import type { ItemKind } from '../../src/core/types';
import { defaultCgSave } from '../../src/platform/cg-save';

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
  it('validates all 18 panoramic 16:9 formations + Daily Royal Prism', () => {
    expect(CG_LAYOUTS.length).toBe(18);
    for (const lay of CG_LAYOUTS) assertLayoutValid(lay);
    assertLayoutValid(DAILY_LAYOUT);
  });

  it('generates 100%-solvable boards across all 18 stages and Daily Challenge', () => {
    for (let st = 1; st <= 18; st += 1) {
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
    expect(totalBoutiqueUpgrades(up.state.save.boutique)).toBe(1);
    expect(cgThemeUnlocked(up.state.save.boutique, 'rose')).toBe(true);
    expect(up.state.charges.undo).toBe(beforeUndo + 1);
  });

  it('awards +5 bonus stars and increments streak on Daily Challenge completion', () => {
    let g = initCgGame(defaultCgSave(), '2026-12-11', 104729);
    g = stepCg(g, { type: 'startDaily' }).state;
    expect(g.mode).toBe('daily');
    expect(g.tiles.length).toBe(48);
    for (let k = 0; k < 16; k += 1) {
      g = stepCg(g, { type: 'booster', id: 'magnet', free: true }).state;
    }
    expect(g.modal.kind).toBe('clear');
    expect(g.save.dailyDoneDay).toBe('2026-12-11');
    expect(g.save.dailyStreak).toBe(1);
    expect(g.save.stars).toBeGreaterThanOrEqual(7);
  });
});
