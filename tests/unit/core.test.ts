import { describe, it, expect } from 'vitest';
import { toScreen, toWorld, WORLD_W, WORLD_H, type ViewState } from '../../src/engine/projection';
import { createDefaultSave, getDpBalance, mergeSaves } from '../../src/game/save';
import { generateDailyChallenge } from '../../src/game/daily';
import { CASES } from '../../src/content/cases';

describe('projection.ts round-trip accuracy', () => {
  it('round-trips world -> screen -> world within 0.01 px across tilts, depths & mirror', () => {
    const views: ViewState[] = [
      { cx: 1600, cy: 900, zoom: 0.45, vw: 1280, vh: 720, tx: 0.4, ty: -0.3, amp: 10, focus: 0.5 },
      { cx: 920, cy: 1120, zoom: 1.35, vw: 390, vh: 844, tx: -0.6, ty: 0.5, amp: 7, focus: 0.5 },
      { cx: 2100, cy: 650, zoom: 0.85, vw: 1920, vh: 1080, tx: 0.25, ty: 0.15, amp: 10, focus: 0.5, mirrorX: true },
    ];
    for (const v of views) {
      for (const d of [0.1, 0.5, 0.9]) {
        for (const [wx, wy] of [[200, 300], [1600, 900], [2950, 1520]]) {
          const s = toScreen(v, wx, wy, d);
          const back = toWorld(v, s.x, s.y, d);
          expect(Math.abs(back.x - wx)).toBeLessThan(0.01);
          expect(Math.abs(back.y - wy)).toBeLessThan(0.01);
        }
      }
    }
  });
});

describe('save.ts merge & derived DP balance', () => {
  it('derives DP balance accurately and merges idempotently', () => {
    const a = createDefaultSave();
    a.dpEarnedTotal = 800;
    a.skills.steady = 1; // costs 150
    expect(getDpBalance(a)).toBe(650);

    const b = createDefaultSave();
    b.dpEarnedTotal = 1200;
    b.skills.steady = 2; // costs 150 + 350 = 500
    b.cases.c01 = { solved: { rookie: true }, stars: { rookie: 3 }, bestTimeMs: { rookie: 90000 }, gagsFound: ['c1_g_1'], gusSpotted: true, badges: [] };

    const merged = mergeSaves(a, b);
    expect(merged.dpEarnedTotal).toBe(1200);
    expect(merged.skills.steady).toBe(2);
    expect(merged.cases.c01.stars.rookie).toBe(3);
    expect(getDpBalance(merged)).toBe(700);
  });
});

describe('daily.ts 90-day determinism & non-repeating modifiers', () => {
  it('generates identical daily challenges for the same date and never repeats modifier on consecutive days', () => {
    let prevMod = '';
    const start = new Date('2026-12-06T00:00:00Z');
    for (let i = 0; i < 90; i++) {
      const d = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
      const run1 = generateDailyChallenge(CASES, d);
      const run2 = generateDailyChallenge(CASES, d);
      expect(run1).toEqual(run2);
      expect(run1.modifier).not.toBe(prevMod);
      prevMod = run1.modifier;
    }
  });
});

describe('cases.ts content integrity across all 6 cases', () => {
  it('verifies every case has 4 suspects, 10 clues, 3 decoys, 3 gags, valid culprit, and well-spaced clues', () => {
    expect(CASES.length).toBe(6);
    for (const c of CASES) {
      expect(c.suspects.length).toBe(4);
      expect(c.clues.length).toBe(10);
      expect(c.redHerrings.length).toBe(3);
      expect(c.wildGags.length).toBe(3);
      expect(c.suspects.some((s) => s.id === c.culpritId)).toBe(true);
      expect(c.deductionHowOptions.filter((o) => o.correct).length).toBe(1);
      expect(c.deductionWhyOptions.filter((o) => o.correct).length).toBe(1);

      // Every clue is within playable world bounds and reasonably spaced from other clues
      for (let i = 0; i < c.clues.length; i++) {
        const a = c.clues[i].placement;
        expect(a.x).toBeGreaterThan(200);
        expect(a.x).toBeLessThan(WORLD_W - 200);
        expect(a.y).toBeGreaterThan(150);
        expect(a.y).toBeLessThan(WORLD_H - 150);
        for (let j = i + 1; j < c.clues.length; j++) {
          const b = c.clues[j].placement;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          expect(dist, `${c.id} clues ${c.clues[i].id} & ${c.clues[j].id} too close`).toBeGreaterThanOrEqual(130);
        }
      }
    }
  });
});
