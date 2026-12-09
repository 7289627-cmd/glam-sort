import { expect, test } from 'vitest';
import { CHARGE_MAX, initGame, step, TRAY_MAX } from '../../src/core/engine';
import { allItems, buildBoard, levelSpec } from '../../src/core/levels';
import { starChestReady } from '../../src/core/meta';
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
  let s = step(initGame(defaultSave(), '2026-12-09'), { type: 'start' }).state;
  for (let cid = 0; cid < 3; cid += 1) s = step(s, { type: 'pick', cellId: cid }).state;
  expect(s.cleared).toBe(1);
  expect(s.charge).toBe(1);

  const startMag = s.save.charges.magnet;
  let bonusFired = false;
  for (let k = 0; k < CHARGE_MAX - 1; k += 1) {
    const res = step(s, { type: 'booster', id: 'magnet', free: true });
    s = res.state;
    if (res.fx.some((e) => e.kind === 'bonusMagnet')) bonusFired = true;
  }
  expect(bonusFired).toBe(true);
  expect(s.save.charges.magnet).toBe(startMag + 1);

  s = step(s, { type: 'booster', id: 'magnet', free: true }).state;
  expect(s.wave).toBe(2);
  expect(s.modal.kind).toBe('none');
});

test('progression meta: shop themes, booster purchases, daily gift, 9-star chest, and win-streak buffs', () => {
  let s = initGame({ ...defaultSave(), coins: 500, stars: { '1': 3, '2': 3, '3': 3 }, winStreak: 2 }, '2026-12-09');
  expect(s.charge).toBe(2); // 2-win streak starts with 2 pre-filled charge pips!
  expect(starChestReady(s.save)).toBe(true);

  s = step(s, { type: 'openStarChest' }).state;
  expect(s.modal.kind).toBe('chest');
  expect(s.save.chestsClaimed).toBe(1);

  s = step(s, { type: 'selectTheme', id: 'rose' }).state;
  expect(s.save.theme).toBe('rose');
  expect(s.save.unlockedThemes).toContain('rose');

  const prevUndo = s.save.charges.undo;
  s = step(s, { type: 'buyBooster', id: 'undo' }).state;
  expect(s.save.charges.undo).toBe(prevUndo + 1);

  s = step(s, { type: 'claimDaily' }).state;
  expect(s.save.lastDailyDate).toBe('2026-12-09');
  expect(s.save.dailyDay).toBe(2);
  expect(TRAY_MAX).toBe(7);
});

test('save parser migrates v4/v5 cleanly and preserves v6 meta state', () => {
  expect(parseSave(null).v).toBe(6);
  expect(parseSave({ v: 5, level: 4, stars: { '1': 3 } }).stars['1']).toBe(3);
  const ok = parseSave({
    v: 6,
    level: 5,
    bestScore: 2400,
    coins: 310,
    winStreak: 3,
    charges: { undo: 4, magnet: 1, shuffle: 0 },
    stars: { '1': 3, '2': 2 },
    theme: 'sapphire',
    unlockedThemes: ['velvet', 'sapphire'],
    chestsClaimed: 1,
    dailyDay: 4,
    lastDailyDate: '2026-12-09',
    muted: true,
  });
  expect(ok.theme).toBe('sapphire');
  expect(ok.winStreak).toBe(3);
  expect(ok.chestsClaimed).toBe(1);
});
