import { describe, expect, it } from 'vitest';
import { initGame, step, TRAY_MAX } from '../../src/core/engine';
import { allItems, buildBoard, waveSpec } from '../../src/core/levels';
import { runBarProgress, tierAt } from '../../src/core/meta';
import type { GameState, ItemKind } from '../../src/core/types';
import { defaultSave } from '../../src/platform/save';

function countKinds(items: readonly { kind: ItemKind }[]): Map<ItemKind, number> {
  const m = new Map<ItemKind, number>();
  for (const item of items) m.set(item.kind, (m.get(item.kind) ?? 0) + 1);
  return m;
}

function fillTrayDistinct(s0: GameState): GameState {
  let s = s0;
  const seen = new Set<ItemKind>();
  for (const c of s.cells) {
    const top = c.stack[0];
    if (!top || seen.has(top.kind)) continue;
    seen.add(top.kind);
    s = step(s, { type: 'pick', cellId: c.id }).state;
    if (s.tray.length >= TRAY_MAX || s.modal.kind !== 'none') break;
  }
  return s;
}

describe('GLAM SORT! Block-Blast Endless Engine', () => {
  it('opens on clean title screen, plays into Wave 1 (3x3), and scales Wave 2-10 into solvable 4x4 pinch boards', () => {
    const t = initGame(defaultSave());
    expect(t.modal.kind).toBe('title');
    const g = step(t, { type: 'play' }).state;
    expect(g.modal.kind).toBe('none');
    expect(g.spec.cols).toBe(3);
    expect(g.cells.length).toBe(9);
    expect(g.revivesLeft).toBe(1);
    for (let w = 1; w <= 10; w += 1) {
      const spec = waveSpec(w);
      expect(spec.cols).toBe(w === 1 ? 3 : 4);
      const [cells] = buildBoard(spec, w * 9973);
      for (const [, n] of countKinds(allItems(cells))) expect(n % 3).toBe(0);
    }
    expect(waveSpec(5).pinchRatio).toBeGreaterThan(waveSpec(2).pinchRatio);
  });

  it('grows the run bar, awards milestone booster, and seamlessly rolls Wave 1 into Big 4x4 Wave 2', () => {
    let g: GameState = step(initGame(defaultSave()), { type: 'play' }).state;
    let sawMilestone = false;
    let sawWaveClear = false;
    for (let i = 0; i < 6; i += 1) {
      const r = step(g, { type: 'booster', id: 'magnet', free: true });
      g = r.state;
      if (r.fx.some((e) => e.kind === 'milestone')) sawMilestone = true;
      if (r.fx.some((e) => e.kind === 'waveClear')) sawWaveClear = true;
    }
    expect(sawWaveClear).toBe(true);
    expect(sawMilestone).toBe(true);
    expect(g.spec.wave).toBe(2);
    expect(g.spec.cols).toBe(4);
    expect(g.cells.length).toBe(16);
    expect(g.score).toBeGreaterThanOrEqual(tierAt(0).goal);
    const bar = runBarProgress(g.score, g.tierIndex, g.runBestStart);
    expect(bar.pct).toBeGreaterThanOrEqual(0);
    expect(bar.pct).toBeLessThanOrEqual(100);
  });
});

describe('GLAM SORT! Scarcity Revive', () => {
  it('allows one rewarded revive per run then ends the run on second full tray', () => {
    let g: GameState = step(initGame({ ...defaultSave(), bestScore: 1500 }), { type: 'play' }).state;
    for (let k = 0; k < 28 && g.spec.wave < 4; k += 1) {
      g = step(g, { type: 'booster', id: 'magnet', free: true }).state;
    }
    g = fillTrayDistinct(g);
    expect(g.modal.kind).toBe('revive');
    g = step(g, { type: 'revive' }).state;
    expect(g.modal.kind).toBe('none');
    expect(g.revivesLeft).toBe(0);
    expect(g.tray.length).toBe(4);
    g = fillTrayDistinct(g);
    expect(g.modal.kind).toBe('gameover');
  });
});
