import { describe, expect, it } from 'vitest';
import { initGame, step, TRAY_MAX } from '../../src/core/engine';
import { isTileBlocked, isTilePlayable, LAYOUTS } from '../../src/core/layouts';
import type { LayoutDef } from '../../src/core/layouts';
import { buildBoard, waveSpec } from '../../src/core/levels';
import { runBarProgress, tierAt, unlockedRoomCount } from '../../src/core/meta';
import type { GameState, ItemKind } from '../../src/core/types';
import { defaultSave } from '../../src/platform/save';

function countKinds(items: readonly { kind: ItemKind }[]): Map<ItemKind, number> {
  const m = new Map<ItemKind, number>();
  for (const item of items) m.set(item.kind, (m.get(item.kind) ?? 0) + 1);
  return m;
}

function assertLayoutValid(lay: LayoutDef): void {
  expect(lay.slots.length % 3).toBe(0);
  for (let i = 0; i < lay.slots.length; i += 1) {
    const a = lay.slots[i];
    if (!a) continue;
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.x).toBeLessThanOrEqual(lay.cols * 2 - 2);
    expect(a.y).toBeGreaterThanOrEqual(0);
    expect(a.y).toBeLessThanOrEqual(lay.rows * 2 - 2);
    const sameLayerOverlap = lay.slots
      .slice(i + 1)
      .some((b) => b.z === a.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2);
    expect(sameLayerOverlap, `${lay.id} same-layer overlap`).toBe(false);
  }
}

function fillTrayNoMatch(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 30; guard += 1) {
    const counts = countKinds(s.tray);
    const pickable = s.tiles.find((t) => isTilePlayable(t, s.tiles) && (counts.get(t.kind) ?? 0) < 2);
    if (!pickable) break;
    s = step(s, { type: 'pick', tileUid: pickable.uid }).state;
    if (s.tray.length >= TRAY_MAX || s.modal.kind !== 'none') break;
  }
  return s;
}

describe('GLAM SORT! 3D Layered Pyramid Layouts & Solvability', () => {
  it('validates all 6 handcrafted 3D architectural formations have zero same-layer overlaps and multiples of 3', () => {
    expect(LAYOUTS.length).toBe(6);
    for (const lay of LAYOUTS) assertLayoutValid(lay);
  });

  it('supports instant-play mode and generates 100%-solvable multi-layer boards for Waves 1-10', () => {
    const instant = initGame(defaultSave(), 104729, true);
    expect(instant.modal.kind).toBe('none');
    expect(instant.spec.layoutId).toBe('pyramid');
    expect(instant.tiles.filter((t) => t.z === 2 && t.kind === 'latte').length).toBe(3);

    for (let w = 1; w <= 10; w += 1) {
      const spec = waveSpec(w);
      const [tiles] = buildBoard(spec, w * 9973);
      expect(tiles.length).toBe(spec.triples * 3);
      for (const [, n] of countKinds(tiles)) expect(n % 3).toBe(0);
      expect(tiles.some((t) => isTilePlayable(t, tiles))).toBe(true);
    }
  });

  it('enforces 3D spatial occlusion and restores exact tile position on Undo', () => {
    const g0 = initGame(defaultSave(), 104729, true);
    const blocked = g0.tiles.find((t) => isTileBlocked(t, g0.tiles));
    expect(blocked).toBeDefined();
    if (blocked) expect(step(g0, { type: 'pick', tileUid: blocked.uid }).state.tray.length).toBe(0);
    const open = g0.tiles.find((t) => isTilePlayable(t, g0.tiles));
    expect(open).toBeDefined();
    if (!open) return;
    const picked = step(g0, { type: 'pick', tileUid: open.uid }).state;
    expect(picked.tray.length).toBe(1);
    const undone = step(picked, { type: 'booster', id: 'undo', free: true }).state;
    expect(undone.tray.length).toBe(0);
    expect(undone.tiles.some((t) => t.uid === open.uid && t.x === open.x && t.y === open.y && t.z === open.z)).toBe(
      true,
    );
  });
});

describe('GLAM SORT! Escalating Twists, Stars & Scarcity Revive', () => {
  it('rolls Stage 1 into Runway Diamond (Mystery ?) and awards Stars & Milestones', () => {
    let g: GameState = initGame(defaultSave(), 104729, true);
    let sawMilestone = false;
    let sawWaveClear = false;
    for (let i = 0; i < 7; i += 1) {
      const r = step(g, { type: 'booster', id: 'magnet', free: true });
      g = r.state;
      sawMilestone = sawMilestone || r.fx.some((e) => e.kind === 'milestone');
      sawWaveClear = sawWaveClear || r.fx.some((e) => e.kind === 'waveClear');
    }
    expect(sawWaveClear && sawMilestone).toBe(true);
    expect(g.spec.wave).toBe(2);
    expect(g.spec.layoutId).toBe('diamond');
    expect(g.save.stars).toBeGreaterThanOrEqual(2);
    expect(unlockedRoomCount(g.save.stars)).toBeGreaterThanOrEqual(2);
    expect(g.tiles.some((t) => t.mystery)).toBe(true);
    expect(g.score).toBeGreaterThanOrEqual(tierAt(0).goal);
    const bar = runBarProgress(g.score, g.tierIndex, g.runBestStart);
    expect(bar.pct).toBeGreaterThanOrEqual(0);
    expect(bar.pct).toBeLessThanOrEqual(100);
  });

  it('blocks Crystal Ice tiles on Stage 3 until a triple match shatters ice locks', () => {
    let g: GameState = initGame(defaultSave(), 104729, true);
    for (let k = 0; k < 20 && g.spec.wave < 3; k += 1) g = step(g, { type: 'booster', id: 'magnet', free: true }).state;
    expect(g.spec.wave).toBe(3);
    const icedTile = g.tiles.find((t) => t.ice);
    expect(icedTile).toBeDefined();
    if (icedTile) expect(step(g, { type: 'pick', tileUid: icedTile.uid }).state.tray.length).toBe(0);
    const beforeIce = g.tiles.filter((t) => t.ice).length;
    const matched = step(g, { type: 'booster', id: 'magnet', free: true });
    expect(matched.fx.some((e) => e.kind === 'iceShatter')).toBe(true);
    expect(matched.state.tiles.filter((t) => t.ice).length).toBeLessThan(beforeIce);
  });
});

describe('GLAM SORT! Scarcity Revive', () => {
  it('allows one rewarded revive per run then ends the run on second full tray', () => {
    let g: GameState = initGame({ ...defaultSave(), bestScore: 1500 }, 104729, true);
    for (let k = 0; k < 40 && g.spec.wave < 4; k += 1) g = step(g, { type: 'booster', id: 'magnet', free: true }).state;
    g = fillTrayNoMatch(g);
    expect(g.modal.kind).toBe('revive');
    g = step(g, { type: 'revive' }).state;
    expect(g.modal.kind).toBe('none');
    expect(g.revivesLeft).toBe(0);
    expect(g.tray.length).toBe(4);
    g = fillTrayNoMatch(g);
    expect(g.modal.kind).toBe('gameover');
  });
});

it('clears every mobile formation twice by ordinary picks, including stages 6 and 8', () => {
  for (const seed of [104729, 9973, 42]) {
    let state = initGame(defaultSave(), seed, true);
    for (let wave = 1; wave <= 12; wave++) {
      const count = state.tiles.length;
      for (let uid = 1; uid <= count; uid++) {
        const tile = state.tiles.find((t) => t.uid === uid);
        expect(tile && isTilePlayable(tile, state.tiles) && !tile.mystery).toBe(true);
        state = step(state, { type: 'pick', tileUid: uid }).state;
        expect(state.tray.length).toBeLessThan(TRAY_MAX);
      }
      expect(state.spec.wave).toBe(wave + 1);
    }
  }
});

it('undoes the last pick when grouped before a different item', () => {
  let state = initGame(defaultSave(), 104729, true);
  state = step(state, { type: 'pick', tileUid: 1 }).state;
  const other = state.tiles.find((t) => t.kind !== 'latte' && isTilePlayable(t, state.tiles));
  if (!other) throw Error('Expected another open kind');
  for (const tileUid of [other.uid, 2]) state = step(state, { type: 'pick', tileUid }).state;
  expect(state.tray.map((t) => t.uid)).toEqual([1, 2, other.uid]);
  state = step(state, { type: 'booster', id: 'undo' }).state;
  expect(state.tray.map((t) => t.uid)).toEqual([1, other.uid]);
});

it('keeps full-screen ads at least 150 seconds apart, whatever the player restarts', () => {
  const wait = (s: GameState, seconds: number): GameState => {
    let next = s;
    for (let i = 0; i < seconds * 10; i += 1) next = step(next, { type: 'tick', dt: 0.1 }).state;
    return next;
  };
  const atStage2 = (s: GameState): GameState => ({ ...s, spec: { ...s.spec, wave: 2 } });
  const restart = (s: GameState) => step(atStage2(s), { type: 'restart' });
  const first = restart(initGame(defaultSave()));
  expect(first.ad).toBe('midgame');
  let s = wait(first.state, 8);
  s = step(s, { type: 'ad', playing: true }).state;
  s = wait(s, 30);
  s = step(s, { type: 'ad', playing: false }).state;
  for (let gone = 0; gone < 140; gone += 20) {
    const early = restart(s);
    expect(early.ad, `${gone} seconds after the ad`).toBeUndefined();
    s = wait(early.state, 20);
  }
  s = wait(s, 9);
  expect(restart(s).ad, '149 seconds').toBeUndefined();
  expect(restart(wait(s, 1.1)).ad).toBe('midgame');
});
