import { expect, test } from 'vitest';
import { CHARGE_MAX, initGame, step, TRAY_MAX } from '../../src/core/engine';
import { allItems, buildBoard, levelSpec } from '../../src/core/levels';
import { defaultSave, parseSave } from '../../src/platform/save';

test('levels 1..12 across waves 1..3 always spawn exact multiples of 3', () => {
  for (let lv = 1; lv <= 12; lv += 1) {
    for (const w of [1, 2, 3] as const) {
      const spec = levelSpec(lv, w);
      const [cubbies] = buildBoard(spec, lv * 1337 + w, w);
      const items = allItems(cubbies);
      const counts = new Map<string, number>();
      for (const it of items) counts.set(it.kind, (counts.get(it.kind) ?? 0) + 1);
      expect(items.length).toBe(spec.triples * 3);
      for (const [k, n] of counts) expect(n % 3, `L${lv}W${w} ${k}`).toBe(0);
    }
  }
});

test('Level 1 tutorial blasts triple, fills charge bar to free magnet, and flows seamlessly to Wave 2', () => {
  let s = step(initGame(defaultSave()), { type: 'start' }).state;
  for (let cid = 0; cid < 3; cid += 1) {
    const res = step(s, { type: 'pick', cubbyId: cid, slot: 1 });
    s = res.state;
  }
  expect(s.cleared).toBe(1);
  expect(s.charge).toBe(1);
  expect(s.score).toBe(60);

  // Trigger 4 more matches -> hits CHARGE_MAX (5) -> awards +1 free Magnet!
  const startMag = s.save.charges.magnet;
  let bonusFired = false;
  for (let k = 0; k < CHARGE_MAX - 1; k += 1) {
    const res = step(s, { type: 'booster', id: 'magnet', free: true });
    s = res.state;
    if (res.fx.some((e) => e.kind === 'bonusMagnet')) bonusFired = true;
  }
  expect(bonusFired).toBe(true);
  expect(s.save.charges.magnet).toBe(startMag + 1);

  // Clear remaining triples in Wave 1 -> seamlessly advances to Wave 2 with combo kept alive!
  for (let k = 0; k < 3; k += 1) {
    s = step(s, { type: 'booster', id: 'magnet', free: true }).state;
  }
  expect(s.wave).toBe(2);
  expect(s.modal.kind).toBe('none');
  expect(s.combo).toBeGreaterThanOrEqual(8);
});

test('boosters undo, magnet, shuffle and tray-full revive work deterministically', () => {
  let s = step(initGame(defaultSave()), { type: 'start' }).state;
  s = step(s, { type: 'pick', cubbyId: 0, slot: 0 }).state;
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

test('save parser rejects corrupt data cleanly and preserves valid v4 state', () => {
  expect(parseSave(null).v).toBe(4);
  expect(parseSave({ v: 3, level: 99 }).level).toBe(1);
  const ok = parseSave({
    v: 4,
    level: 5,
    bestScore: 2400,
    coins: 310,
    charges: { undo: 4, magnet: 1, shuffle: 0 },
    muted: true,
  });
  expect(ok.level).toBe(5);
  expect(ok.bestScore).toBe(2400);
  expect(ok.coins).toBe(310);
  expect(ok.muted).toBe(true);
});
