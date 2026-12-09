import { expect, test } from 'vitest';
import { CHARGE_MAX, initGame, step, TRAY_MAX } from '../../src/core/engine';
import { allItems, buildBoard, levelSpec } from '../../src/core/levels';
import { defaultSave, parseSave } from '../../src/platform/save';

test('levels 1..12 across waves 1..3 spawn exact multiples of 3 and use 3x3 then big 4x4 grids', () => {
  expect(levelSpec(1, 1).cols).toBe(3);
  for (let lv = 2; lv <= 12; lv += 1) {
    expect(levelSpec(lv, 1).cols).toBe(4);
    expect(levelSpec(lv, 1).rows).toBe(4);
  }
  for (let lv = 1; lv <= 12; lv += 1) {
    for (const w of [1, 2, 3] as const) {
      const spec = levelSpec(lv, w);
      const [cells] = buildBoard(spec, lv * 1337 + w, w);
      const items = allItems(cells);
      const counts = new Map<string, number>();
      for (const it of items) counts.set(it.kind, (counts.get(it.kind) ?? 0) + 1);
      expect(items.length).toBe(spec.triples * 3);
      for (const [k, n] of counts) expect(n % 3, `L${lv}W${w} ${k}`).toBe(0);
    }
  }
});

test('Stage 1 tutorial blasts triple, fills charge bar to free magnet, and flows seamlessly to Wave 2', () => {
  let s = step(initGame(defaultSave()), { type: 'start' }).state;
  for (let cid = 0; cid < 3; cid += 1) {
    s = step(s, { type: 'pick', cellId: cid }).state;
  }
  expect(s.cleared).toBe(1);
  expect(s.charge).toBe(1);
  expect(s.score).toBe(60);

  const startMag = s.save.charges.magnet;
  let bonusFired = false;
  for (let k = 0; k < CHARGE_MAX - 1; k += 1) {
    const res = step(s, { type: 'booster', id: 'magnet', free: true });
    s = res.state;
    if (res.fx.some((e) => e.kind === 'bonusMagnet')) bonusFired = true;
  }
  expect(bonusFired).toBe(true);
  expect(s.save.charges.magnet).toBe(startMag + 1);

  // Clear last triple in Wave 1 (6 total) -> seamlessly advances to Wave 2!
  s = step(s, { type: 'booster', id: 'magnet', free: true }).state;
  expect(s.wave).toBe(2);
  expect(s.modal.kind).toBe('none');
  expect(s.combo).toBeGreaterThanOrEqual(6);
});

test('boosters undo, magnet, shuffle and tray-full revive work deterministically', () => {
  let s = step(initGame(defaultSave()), { type: 'start' }).state;
  s = step(s, { type: 'pick', cellId: 3 }).state;
  expect(s.tray.length).toBe(1);

  s = step(s, { type: 'booster', id: 'undo' }).state;
  expect(s.tray.length).toBe(0);
  expect(s.save.charges.undo).toBe(2);

  s = step(s, { type: 'booster', id: 'magnet' }).state;
  expect(s.cleared).toBe(1);
  expect(s.save.charges.magnet).toBe(1);

  s = step(s, { type: 'booster', id: 'shuffle' }).state;
  expect(s.save.charges.shuffle).toBe(1);

  const revived = step({ ...s, modal: { kind: 'revive' as const } }, { type: 'revive' }).state;
  expect(revived.modal.kind).toBe('none');
  expect(revived.revived).toBe(true);
  expect(TRAY_MAX).toBe(7);
});

test('save parser migrates v4 cleanly and preserves v5 stars + progression', () => {
  expect(parseSave(null).v).toBe(5);
  expect(parseSave({ v: 4, level: 4, bestScore: 1200, coins: 90 }).level).toBe(4);
  const ok = parseSave({
    v: 5,
    level: 5,
    bestScore: 2400,
    coins: 310,
    charges: { undo: 4, magnet: 1, shuffle: 0 },
    stars: { '1': 3, '2': 2 },
    muted: true,
  });
  expect(ok.level).toBe(5);
  expect(ok.stars['1']).toBe(3);
  expect(ok.stars['2']).toBe(2);
});
