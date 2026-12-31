import { beforeEach, expect, it, vi } from 'vitest';
import { initCgGame } from '../../src/core/cg-engine';
import type { CgState } from '../../src/core/cg-types';
import type { FxEvent } from '../../src/core/types';
import { defaultCgSave } from '../../src/platform/cg-save';
import type * as Voice from '../../src/view/voice';

let voice: typeof Voice;
beforeEach(async () => {
  vi.resetModules();
  voice = await import('../../src/view/voice');
});
const scene = (wave: number): CgState => initCgGame({ ...defaultCgSave(), unlockedStage: wave }, '2026-12-31');
const pop = (combo: number, last = false): FxEvent => ({
  kind: 'pop',
  combo,
  last,
  pts: 10,
  slots: [0, 1, 2],
  item: 'latte',
});
const clear = (): FxEvent => ({ kind: 'waveClear', wave: 1, pts: 10, stars: 3 });
const clip = (ev: FxEvent): string => voice.lineFor(ev)?.clip ?? '';

it('takes turns: one voice on odd stages, the other on even ones and in the daily', () => {
  for (const [stage, who] of [
    [1, 'bright'],
    [2, 'warm'],
    [3, 'bright'],
  ] as const) {
    voice.setScene(scene(stage));
    for (const ev of [clear(), pop(3), pop(5), pop(9)]) expect(clip(ev)).toContain(`vo-${who}-`);
  }
  voice.setScene({ ...scene(1), mode: 'daily' });
  expect(clip(clear())).toContain('vo-warm-');
});

it('gives the eye and the ear the same words, and brings none back before the others were heard', () => {
  voice.setScene(scene(4));
  const once = clear();
  const heard = [clip(once), ...Array.from({ length: 23 }, () => clip(clear()))];
  expect(clip(once)).toBe(heard[0]);
  expect(new Set(heard.slice(0, 6)).size).toBe(6);
  heard.slice(1).forEach((next, i) => expect(next, 'never the same one twice running').not.toBe(heard[i]));
});

it('has own words for a hard stage and for the last match, and none for two matches in a row', () => {
  voice.setScene(scene(10));
  expect(clip(clear())).toMatch(/magnificent|conquered/);
  voice.setScene(scene(5));
  expect(clip(pop(1, true))).toBe('vo-bright-final-match');
  expect([1, 2].map((combo) => voice.lineFor(pop(combo)))).toEqual([undefined, undefined]);
  for (const kind of ['warn', 'fail', 'undo'] as const) expect(voice.lineFor({ kind })).toBeUndefined();
});
