import { expect, it } from 'vitest';
import { joinSaves } from '../../src/core/cg-join';
import { loadCgBoard } from '../../src/core/cg-stage';
import type { CgSave } from '../../src/core/cg-types';
import { defaultCgSave } from '../../src/platform/cg-save';

/* Two devices or two tabs that both went on from the same save. */
const base: CgSave = {
  ...defaultCgSave(),
  tag: 'mine',
  unlockedStage: 3,
  winStreak: 2,
  stars: 4,
  totalStarsEarned: 6,
  dailyDoneDay: '2026-12-29',
  dailyStreak: 4,
  dailyBest: 5,
};
const won: CgSave = {
  ...base,
  unlockedStage: 4,
  winStreak: 3,
  stars: 7,
  totalStarsEarned: 9,
  bonus: { undo: 0, magnet: 1, shuffle: 0 },
};

it('counts a forgiven day of the daily once', () => {
  const now = { ...base, dailyDoneDay: '2026-12-31', dailyStreak: 5 };
  expect(joinSaves({ base, now, portal: base })).toMatchObject({ dailyStreak: 5, dailyBest: 5 });
  expect(joinSaves({ base, now: base, portal: now })).toMatchObject({ dailyStreak: 5, dailyBest: 5 });
});

it('adds days won on two devices, also over a forgiven day', () => {
  const early = { ...base, dailyDoneDay: '2026-12-30', dailyStreak: 5 };
  const late = { ...base, dailyDoneDay: '2027-01-01', dailyStreak: 1 };
  expect(joinSaves({ base, now: early, portal: late })).toMatchObject({ dailyDoneDay: '2027-01-01', dailyStreak: 6 });
  expect(joinSaves({ base, now: late, portal: early }).dailyStreak).toBe(6);
  const gone = { ...late, dailyDoneDay: '2027-01-02' };
  expect(joinSaves({ base, now: early, portal: gone }).dailyStreak, 'two missed days end it').toBe(1);
});

it('gives one Magnet for a third win', () => {
  expect(joinSaves({ base, now: won, portal: base }).bonus.magnet).toBe(1);
  expect(joinSaves({ base, now: base, portal: won }).bonus.magnet).toBe(1);
});

it('a loss on one device does not end the wins of the one that is further on', () => {
  const lost = { ...base, winStreak: 0, losses: 1 };
  for (const [now, portal] of [
    [won, lost],
    [lost, won],
  ] as const)
    expect(joinSaves({ base, now, portal })).toMatchObject({ unlockedStage: 4, winStreak: 3, losses: 0 });
  const again = { ...base, unlockedStage: 5 };
  expect(joinSaves({ base, now: again, portal: lost }), 'lost, then won twice').toMatchObject({
    winStreak: 2,
    losses: 0,
  });
  expect(joinSaves({ base, now: lost, portal: base }), 'a loss still counts').toMatchObject({
    winStreak: 0,
    losses: 1,
  });
});

it('tries lost on the newest stage do not change an old hard stage', () => {
  const board = (losses: number, unlockedStage: number): readonly string[] =>
    loadCgBoard(
      { ...base, unlockedStage, losses },
      { stage: 10, mode: 'journey', dayKey: '2026-12-31', seed: 7 },
    ).tiles.map((t) => t.kind);
  expect(board(2, 11)).toEqual(board(0, 11));
  expect(board(2, 10)).not.toEqual(board(0, 10));
});
