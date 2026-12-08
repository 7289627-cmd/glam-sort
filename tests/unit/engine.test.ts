import { expect, test } from 'vitest';
import { initGame, step, TRAY_MAX } from '../../src/core/engine';
import { allItems, buildBoard, levelSpec } from '../../src/core/levels';
import { defaultSave, parseSave } from '../../src/platform/save';

test('levels 1..12 always spawn exact multiples of 3 for every item kind', () => {
  for (let lv = 1; lv <= 12; lv += 1) {
    const spec = levelSpec(lv);
    const [cubbies] = buildBoard(spec, lv * 1337);
    const items = allItems(cubbies);
    const counts = new Map<string, number>();
    for (const it of items) counts.set(it.kind, (counts.get(it.kind) ?? 0) + 1);
    expect(items.length).toBe(spec.triples * 3);
    for (const [k, n] of counts) expect(n % 3, `level ${lv} ${k}`).toBe(0);
  }
});

test('Level 1 tutorial places 3 pink lattes on front row and clears triple cleanly', () => {
  let s = step(initGame(defaultSave()), { type: 'start' }).state;
  const picks: readonly [number, 0 | 1 | 2][] = [];
  const mutable: [number, 0 | 1 | 2][] = [];
  for (const c of s.cubbies) {
    for (const slot of [0, 1, 2] as const) {
      if (c.layers[0]?.[slot]?.kind === 'latte') mutable.push([c.id, slot]);
    }
  }
  expect(mutable.length).toBeGreaterThanOrEqual(3);
  expect(picks.length).toBe(0);
  let lastPop = false;
  for (const [cubbyId, slot] of mutable.slice(0, 3)) {
    const res = step(s, { type: 'pick', cubbyId, slot });
    s = res.state;
    if (res.fx.some((e) => e.kind === 'pop')) lastPop = true;
  }
  expect(lastPop).toBe(true);
  expect(s.tray.length).toBe(0);
  expect(s.cleared).toBe(1);
  expect(s.combo).toBe(1);
  expect(s.save.coins).toBeGreaterThan(0);
});

test('boosters undo, magnet, shuffle, freeze and revive work deterministically', () => {
  let s = step(initGame(defaultSave()), { type: 'start' }).state;
  const r1 = step(s, { type: 'pick', cubbyId: 0, slot: 0 });
  s = r1.state;
  expect(s.tray.length).toBe(1);

  s = step(s, { type: 'booster', id: 'undo' }).state;
  expect(s.tray.length).toBe(0);
  expect(s.save.charges.undo).toBe(2);

  s = step(s, { type: 'booster', id: 'magnet' }).state;
  expect(s.cleared).toBe(1);
  expect(s.save.charges.magnet).toBe(1);

  s = step(s, { type: 'booster', id: 'freeze' }).state;
  expect(s.freezeLeft).toBe(20);
  const tBefore = s.timeLeft;
  s = step(s, { type: 'tick', dt: 5 }).state;
  expect(s.timeLeft).toBe(tBefore);

  s = step(s, { type: 'booster', id: 'shuffle' }).state;
  expect(s.save.charges.shuffle).toBe(1);

  // Trigger time-up revive
  s = step({ ...s, freezeLeft: 0, timeLeft: 1 }, { type: 'tick', dt: 2 }).state;
  expect(s.modal.kind).toBe('revive');
  s = step(s, { type: 'revive' }).state;
  expect(s.modal.kind).toBe('none');
  expect(s.timeLeft).toBeGreaterThanOrEqual(35);
  expect(TRAY_MAX).toBe(7);
});

test('save parser rejects corrupt data cleanly and preserves valid v3 state', () => {
  expect(parseSave(null).v).toBe(3);
  expect(parseSave({ v: 2, level: 99 }).level).toBe(1);
  const ok = parseSave({
    v: 3,
    level: 4,
    coins: 250,
    streak: 3,
    charges: { undo: 5, magnet: 1, shuffle: 0, freeze: 2 },
    muted: true,
  });
  expect(ok.level).toBe(4);
  expect(ok.coins).toBe(250);
  expect(ok.muted).toBe(true);
});
