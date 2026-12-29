import { expect, it } from 'vitest';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import type { CgAction, CgSave, CgState } from '../../src/core/cg-types';
import { defaultCgSave } from '../../src/platform/cg-save';

const [EVE, DAY] = ['2026-12-24', '2026-12-25'];
const streak = (dailyDoneDay: string, dailyStreak: number): CgSave => ({
  ...defaultCgSave(),
  dailyDoneDay,
  dailyStreak,
});
const run = (s: CgState, ...actions: readonly CgAction[]): CgState => actions.reduce((at, a) => stepCg(at, a).state, s);
const daily = (save: CgSave, dayKey: string): CgState =>
  run(initCgGame(save, dayKey), { type: 'startDaily', dayKey }, { type: 'booster', id: 'magnet', free: true });
function finish(s: CgState): CgState {
  let at = s;
  for (let i = 0; i < 40 && at.modal.kind !== 'clear'; i += 1) {
    at = run(at, { type: 'booster', id: 'magnet', free: true });
  }
  return at;
}

it("yesterday's daily finished after today's neither breaks the streak nor pays twice", () => {
  const old = daily(streak('2026-12-23', 5), EVE);
  const newer = finish(daily(finish(daily(streak('2026-12-23', 5), EVE)).save, DAY)).save;
  expect(newer).toMatchObject({ dailyDoneDay: DAY, dailyStreak: 7 });
  const late = finish(run(old, { type: 'adoptSave', save: newer }, { type: 'refreshDay', dayKey: DAY }));
  expect(late.modal).toMatchObject({ kind: 'clear', isDaily: true, bonusStars: 0 });
  expect(late.save).toMatchObject({ dailyDoneDay: DAY, dailyStreak: 7, bonus: newer.bonus });
  expect(late.save.stars - newer.stars).toBeLessThanOrEqual(3);
});

it('a daily that runs past midnight still pays once', () => {
  const late = finish(run(daily(streak('2026-12-23', 5), EVE), { type: 'refreshDay', dayKey: DAY }));
  expect(late.save).toMatchObject({ dailyDoneDay: EVE, dailyStreak: 6 });
});

it('a clock that once ran years ahead does not lock the daily', () => {
  const save = finish(daily(streak('2031-01-01', 3), DAY)).save;
  expect(save).toMatchObject({ dailyDoneDay: DAY, dailyStreak: 1, bonus: { magnet: 1 } });
});
