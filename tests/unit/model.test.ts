import { expect, test } from 'vitest';
import { CASES, zonesFor } from '../../src/content/cases';
import { dailyPlan } from '../../src/core/daily';
import { dustTargetCells } from '../../src/core/mini';
import { init, isLive, update } from '../../src/core/model';
import type { AppState, Suspect } from '../../src/core/types';
import { defaultSave, loadSave, parseSave, storeSave } from '../../src/platform/save';

const hasAll = (s: Suspect, req: readonly string[]): boolean => req.every((t) => s.has.includes(t));

test('all 4 cases narrow suspects 4 -> 3 -> 2 -> 1 onto culprit', () => {
  for (const c of CASES) {
    const traits = c.beats.flatMap((b) => (b.kind === 'examine' || b.kind === 'lab' ? [b.reveals.trait] : []));
    expect(traits.length, c.id).toBe(3);
    const counts = [0, 1, 2, 3].map((n) => c.suspects.filter((s) => hasAll(s, traits.slice(0, n))).length);
    expect(counts, c.id).toEqual([4, 3, 2, 1]);
    expect(
      c.suspects.findIndex((s) => hasAll(s, traits)),
      c.id,
    ).toBe(c.culprit);
  }
});

test('all 4 cases have >= 18 verified zones, Exhibit A/B must-zones, and stay inside [0,1]', () => {
  for (const c of CASES) {
    const zones = zonesFor(c.id);
    expect(zones.length, c.id).toBeGreaterThanOrEqual(18);
    const ids = zones.map((z) => z.id);
    for (const b of c.beats) if (b.kind === 'hunt') expect(ids, `${c.id}:${b.must}`).toContain(b.must);
    for (const z of zones) {
      const [x, y, rx, ry] = z.hit;
      expect(x - rx, z.id).toBeGreaterThanOrEqual(0);
      expect(x + rx, z.id).toBeLessThanOrEqual(1);
      expect(y - ry, z.id).toBeGreaterThanOrEqual(0);
      expect(y + ry, z.id).toBeLessThanOrEqual(1);
    }
  }
});

test('dailyPlan alternates remix cleanly across 90 consecutive UTC days', () => {
  let prevRemix = '';
  for (let i = 0; i < 90; i += 1) {
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    const plan = dailyPlan(d, ['manor', 'express']);
    expect(plan.remix).not.toBe(prevRemix);
    prevRemix = plan.remix;
  }
});

test('save parser rejects garbage and round-trips cleanly', () => {
  expect(parseSave(null)).toEqual(defaultSave());
  expect(parseSave({ v: 1, garbage: true })).toEqual(defaultSave());
  const bag: Record<string, string> = {};
  const sample = { ...defaultSave(), solved: { manor: { stars: 3 as const, best: 120 } } };
  storeSave((k, v) => {
    bag[k] = v;
  }, sample);
  expect(loadSave((k) => bag[k] ?? null)).toEqual(sample);
});

function clearDayHunt(s0: AppState): AppState {
  if (s0.screen.kind !== 'run' || s0.screen.run.play.kind !== 'hunt') return s0;
  let s = s0;
  const zones = zonesFor('manor');
  for (const id of s0.screen.run.play.hunt.targets) {
    const z = zones.find((x) => x.id === id);
    if (!z) continue;
    if (z.need === 'loupe') {
      s = update(s, {
        type: 'hunt',
        a: { kind: 'lens', lens: { kind: 'loupe', at: { x: z.hit[0], y: z.hit[1] } } },
      }).state;
    }
    const tap = { at: { x: z.hit[0], y: z.hit[1] }, shift: { x: 0, y: 0 }, slop: 0.01, lensR: 0.2 };
    s = update(s, { type: 'hunt', a: { kind: 'tap', tap } }).state;
  }
  return s;
}

test('model transitions coldOpen -> hunt -> examine -> lab and tracks isLive', () => {
  let s = init(defaultSave());
  expect(isLive(s)).toBe(false);
  s = update(s, { type: 'nav', a: { kind: 'start', caseId: 'manor', day: null } }).state;
  expect(isLive(s)).toBe(true);
  s = update(s, { type: 'nav', a: { kind: 'pause', on: true } }).state;
  expect(isLive(s)).toBe(false);
  s = update(s, { type: 'nav', a: { kind: 'pause', on: false } }).state;
  s = update(s, { type: 'nav', a: { kind: 'next', all: true } }).state;
  s = clearDayHunt(s);
  expect(s.screen.kind === 'run' && s.screen.run.play.kind).toBe('examine');
  s = update(s, { type: 'mini', a: { kind: 'brush', cells: dustTargetCells() } }).state;
  expect(s.screen.kind === 'run' && s.screen.run.play.kind).toBe('lab');
  expect(s.screen.kind === 'run' && s.screen.run.traits).toEqual(['left-handed']);
});
