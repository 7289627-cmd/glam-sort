import { afterEach, describe, expect, it, vi } from 'vitest';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import type { CgAction, CgState } from '../../src/core/cg-types';
import { isTilePlayable } from '../../src/core/layouts';
import { defaultCgSave, loadCgSave } from '../../src/platform/cg-save';
import { renderStagesMap } from '../../src/view/cg-overlays';

const DAY = '2026-12-24';
afterEach(() => vi.unstubAllGlobals());
const run = (s: CgState, ...actions: readonly CgAction[]): CgState => actions.reduce((at, a) => stepCg(at, a).state, s);
const magnet: CgAction = { type: 'booster', id: 'magnet', free: true };
const stage = (n: number): CgAction => ({ type: 'startStage', stage: n });
const daily: CgAction = { type: 'startDaily', dayKey: DAY };
const map: CgAction = { type: 'switchTab', tab: 'map' };
const play: CgAction = { type: 'switchTab', tab: 'play' };

function pickOne(s: CgState): CgState {
  const tile = s.tiles.find((t) => isTilePlayable(t, s.tiles));
  if (!tile) throw Error('Expected an open tile');
  return run(s, { type: 'pick', tileUid: tile.uid });
}
function finish(s: CgState): CgState {
  let at = s;
  for (let i = 0; i < 40 && at.modal.kind !== 'clear'; i += 1) at = run(at, magnet);
  expect(at.modal.kind).toBe('clear');
  return at;
}
// One match made and one tile waiting in the tray.
const midStage = (n = 4): CgState =>
  pickOne(run(initCgGame({ ...defaultCgSave(), unlockedStage: n }, DAY), { type: 'tick', dt: 0.1 }, magnet));
const OVER = { kind: 'gameover', isNewBest: false, toBest: 0 } as const;
const same = (a: CgState, b: CgState): void => {
  for (const key of ['mode', 'spec', 'tiles', 'tray', 'score', 'cleared', 'charges', 'revivesLeft'] as const)
    expect(a[key], key).toEqual(b[key]);
};

describe('a board in progress is never thrown away without being asked', () => {
  it('returns to the daily and to the current stage as they were left', () => {
    const today = pickOne(run(midStage(), daily, magnet));
    for (const back of [run(today, daily), run(today, map, daily), run(today, map, play, daily)]) {
      same(back, today);
      expect(back.tab).toBe('play');
    }
    const journey = midStage();
    same(run(journey, map, stage(4)), journey);
  });

  it('keeps the stage while the daily is played, and the daily while a stage is played', () => {
    const journey = midStage();
    const today = pickOne(run(journey, daily, magnet));
    expect(today.mode).toBe('daily');
    same(run(today, map, stage(4)), journey);
    same(run(today, play), journey);
    same(run(today, play, daily), today);
    // Four boosters won in the daily for its score, and the daily's own Magnet, come along.
    same(run(finish(today), { type: 'nextStage' }), { ...journey, charges: { undo: 3, magnet: 5, shuffle: 3 } });
    same(run({ ...today, modal: OVER }, map), journey);
  });

  it('starts fresh on another stage, a finished stage, a game over and a new day', () => {
    const journey = midStage();
    const fresh = (s: CgState): void => {
      expect([s.tray.length, s.cleared, s.score]).toEqual([0, 0, 0]);
      expect(s.tiles).toHaveLength(s.spec.triples * 3);
    };
    fresh(run(journey, stage(3)));
    fresh(run(finish(journey), stage(4)));
    fresh(run({ ...journey, modal: OVER }, stage(4)));
    fresh(run(finish(run(journey, daily)), daily));
    fresh(run(journey, daily, magnet, { type: 'startDaily', dayKey: '2026-12-25' }));
  });
});

describe('charges across the two boards', () => {
  it('does not refill a waiting stage or spend a banked booster twice', () => {
    const undo: CgAction = { type: 'booster', id: 'undo' };
    const save = { ...defaultCgSave(), bonus: { undo: 1, magnet: 0, shuffle: 0 } };
    let journey = pickOne(initCgGame(save, DAY));
    for (let i = 0; i < 2; i += 1) journey = pickOne(run(journey, undo));
    expect(journey.charges.undo).toBe(1);
    const spent = run(pickOne(run(journey, daily)), undo);
    expect(spent.save.bonus.undo).toBe(0);
    expect(run(spent, magnet, play).charges.undo).toBe(0);
    expect(run(journey, daily, { type: 'restart' }, play).charges.undo).toBe(1);
  });
});

it('loads a save commit 35b00be wrote halfway through a daily and carries on', () => {
  const raw =
    '{"bonus":{"undo":0,"magnet":0,"shuffle":0},"v":9,"bestScore":600,"unlockedStage":5,"stageStars":{},"stars":0,"totalStarsEarned":0,"boutique":{"chandelier":0,"espresso":0,"perfume":0,"handbag":0,"vanity":0,"crown":0},"dailyDoneDay":"2026-12-23","dailyStreak":3,"theme":"velvet","musicOff":false,"effectsOff":false,"muted":false,"runs":0}';
  const save = loadCgSave(() => raw);
  expect([save.unlockedStage, save.bestScore, save.dailyStreak]).toEqual([5, 600, 3]);
  const s = initCgGame(save, DAY);
  expect([s.mode, s.spec.wave, s.runBestStart]).toEqual(['journey', 5, 600]);
  const done = finish(run(s, daily));
  expect([done.save.dailyStreak, done.save.unlockedStage]).toEqual([4, 5]);
});

it('shows the daily streak only while it is alive, and leaves the save alone', () => {
  // The winter names on STAGES ask the page which season it is.
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  for (const [dailyDoneDay, today, shown] of [
    ['2026-12-24', '2026-12-24', 6],
    ['2026-12-23', '2026-12-24', 6],
    ['2026-12-31', '2027-01-01', 6],
    ['2026-12-22', '2026-12-24', 6],
    ['2026-12-31', '2027-01-02', 6],
    ['2026-12-21', '2026-12-24', 0],
  ] as const) {
    const s = initCgGame({ ...defaultCgSave(), dailyDoneDay, dailyStreak: 6 }, today);
    expect(renderStagesMap(s), `${dailyDoneDay} seen on ${today}`).toContain(`· ${shown} day streak`);
    expect(s.save.dailyStreak).toBe(6);
  }
});
