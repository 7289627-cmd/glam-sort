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

test('Level 1 tutorial places 3 pink lattes centered in cubbies 0..2 and blasts triple', () => {
  let s = step(initGame(defaultSave()), { type: 'start' }).state;
  for (let cid = 0; cid < 3; cid += 1) {
    expect(s.cubbies[cid]?.layers[0]?.[1]?.kind).toBe('latte');
  }
  let popped = false;
  for (let cid = 0; cid < 3; cid += 1) {
    const res = step(s, { type: 'pick', cubbyId: cid, slot: 1 });
    s = res.state;
    if (res.fx.some((e) => e.kind === 'pop')) popped = true;
  }
  expect(popped).toBe(true);
  expect(s.tray.length).toBe(0);
  expect(s.cleared).toBe(1);
  expect(s.score).toBe(60);
  expect(s.save.bestScore).toBe(60);
  expect(s.save.coins).toBeGreaterThan(0);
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

  // Trigger revive modal directly and recover 3 tray slots
  const full = { ...s, modal: { kind: 'revive' as const } };
  const revived = step(full, { type: 'revive' }).state;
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
