import { expect, test } from 'vitest';
import { FOCUS, hitZone, MAG, registerMiss, startHunt, tickHunt, triggerHuntSkill } from '../../src/core/hunt';
import type { ClueZone, Tap } from '../../src/core/types';

const ZONES: readonly ClueZone[] = [
  { kind: 'exhibit', id: 'cup', label: 'Cup', need: 'eye', exhibit: 'A', hit: [0.5, 0.5, 0.02, 0.02], z: 0.8 },
  { kind: 'item', id: 'sprig', label: 'Sprig', need: 'loupe', hit: [0.3, 0.7, 0.01, 0.01], z: 0.9 },
  { kind: 'trace', id: 'print', label: 'Print', need: 'uv', hit: [0.7, 0.4, 0.02, 0.02], z: 0.3 },
];

const mkTap = (x: number, y: number, sx = 0, sy = 0): Tap => ({
  at: { x, y },
  shift: { x: sx, y: sy },
  slop: 0.004,
  lensR: 0.1,
});

test('hitZone accounts for parallax depth shift accurately', () => {
  const shift = { x: 0.04, y: -0.02 };
  const shiftedX = 0.5 + shift.x * (0.8 - FOCUS);
  const shiftedY = 0.5 + shift.y * (0.8 - FOCUS);
  expect(
    hitZone(ZONES, ['cup'], mkTap(shiftedX, shiftedY, shift.x, shift.y), { lens: { kind: 'off' }, dark: false })?.id,
  ).toBe('cup');
});

test('hitZone enforces loupe 2.5x inverse and gating', () => {
  expect(hitZone(ZONES, ['sprig'], mkTap(0.3, 0.7), { lens: { kind: 'off' }, dark: false })).toBeNull();
  const lensAt = { x: 0.28, y: 0.7 };
  const screenX = lensAt.x + (0.3 - lensAt.x) * MAG;
  expect(hitZone(ZONES, ['sprig'], mkTap(screenX, 0.7), { lens: { kind: 'loupe', at: lensAt }, dark: false })?.id).toBe(
    'sprig',
  );
});

test('hitZone enforces UV gating and blackout dark rule', () => {
  expect(hitZone(ZONES, ['print'], mkTap(0.7, 0.4), { lens: { kind: 'off' }, dark: true })).toBeNull();
  expect(
    hitZone(ZONES, ['print'], mkTap(0.7, 0.4), { lens: { kind: 'uv', at: { x: 0.7, y: 0.4 } }, dark: true })?.id,
  ).toBe('print');
  expect(hitZone(ZONES, ['cup'], mkTap(0.5, 0.5), { lens: { kind: 'off' }, dark: true })).toBeNull();
});

test('fumble lockout triggers on 3 misses within 2 seconds and clears on tick', () => {
  let [h] = startHunt(ZONES, { light: 'day', pick: 2, must: 'cup' }, 42);
  h = registerMiss(h);
  h = registerMiss(h);
  expect(h.fumble).toBe(0);
  h = registerMiss(h);
  expect(h.fumble).toBeGreaterThan(0);
  h = tickHunt(h, 2);
  expect(h.fumble).toBe(0);
});

test('hound and flash boosts work and flash pauses par clock', () => {
  const [h0] = startHunt(ZONES, { light: 'day', pick: 2, must: 'cup' }, 42);
  const hf = triggerHuntSkill(h0, 'flash');
  expect(hf?.boost.kind).toBe('flash');
  if (hf) {
    const ticked = tickHunt(hf, 3);
    expect(ticked.clock).toBe(0);
  }
  const hh = triggerHuntSkill(h0, 'hound');
  expect(hh?.boost.kind).toBe('hound');
});
