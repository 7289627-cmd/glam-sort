import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { adoptSave, joinSaves } from '../../src/core/cg-join';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import type { CgSave } from '../../src/core/cg-types';
import { CG_SAVE_KEY, defaultCgSave, loadCgSave } from '../../src/platform/cg-save';

type Answer = number | 'never' | 'error';
const returning: CgSave = {
  ...defaultCgSave(),
  tag: 'mine',
  bestScore: 9000,
  unlockedStage: 10,
  stageStars: { 1: 3, 9: 2 },
  stars: 12,
  totalStarsEarned: 20,
  boutique: { ...defaultCgSave().boutique, chandelier: 2, crown: 1 },
  dailyDoneDay: '2026-12-23',
  dailyStreak: 6,
  dailyBest: 6,
};
const win = (s: CgSave): CgSave => ({
  ...s,
  stars: s.stars + 3,
  totalStarsEarned: s.totalStarsEarned + 3,
  stageStars: { ...s.stageStars, 2: 3 },
});

let portal: Map<string, string>;
let local: Map<string, string>;
const stored = (from: Map<string, string>): CgSave => loadCgSave((k) => from.get(k) ?? null);

function openPage(answer: Answer): void {
  vi.resetModules();
  const init = (): Promise<void> =>
    new Promise((resolve, reject) => {
      if (answer === 'error') reject(Error('no SDK'));
      if (typeof answer === 'number') setTimeout(resolve, answer);
    });
  const data = {
    getItem: (k: string) => portal.get(k) ?? null,
    setItem: (k: string, v: string) => void portal.set(k, v),
  };
  const ad = { hasAdblock: () => new Promise<boolean>(() => undefined) };
  vi.stubGlobal('window', {
    CrazyGames: { SDK: { init, data, ad } },
    localStorage: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => local.set(k, v) },
    setTimeout,
    clearTimeout,
  });
}

/** One visit: open the page, win a stage once the game is up, stay for 25 seconds. */
async function visit(answer: Answer, play: (s: CgSave) => CgSave = win): Promise<CgSave> {
  openPage(answer);
  const sdk = await import('../../src/platform/sdk');
  const sync = await import('../../src/platform/cg-sync');
  let save = defaultCgSave();
  let opened = false;
  const start = sdk.initSdk(vi.fn(), vi.fn(), () => (save = sync.bringInPortal(save)));
  void start.then(() => {
    opened = true;
    save = play(sync.openCgSave());
    sync.keepCgSave(save);
  });
  await vi.advanceTimersByTimeAsync(3100);
  expect(opened, 'the game opens within about 3 seconds').toBe(true);
  await vi.advanceTimersByTimeAsync(22000);
  return save;
}

beforeEach(() => {
  vi.useFakeTimers();
  portal = new Map([[CG_SAVE_KEY, JSON.stringify(returning)]]);
  local = new Map();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each<Answer>([1000, 5000, 20000])(
  'an SDK that answers after %s ms brings the save in and keeps the win',
  async (ms) => {
    expect(await visit(ms)).toMatchObject({ unlockedStage: 10, stars: 15, totalStarsEarned: 23, dailyStreak: 6 });
    expect(stored(portal)).toMatchObject({ unlockedStage: 10, stars: 15, stageStars: { 1: 3, 2: 3, 9: 2 } });
    expect(await visit(1000, (s) => s)).toEqual(stored(portal));
    expect(stored(portal).stars).toBe(15);
  },
);

it.each<Answer>(['never', 'error'])(
  'a win during a visit where the SDK answers %s reaches the next visit',
  async (bad) => {
    await visit(bad);
    expect(stored(portal).stars, 'the portal was away').toBe(12);
    expect(await visit(1000, (s) => s)).toMatchObject({ unlockedStage: 10, stars: 15 });
    expect(await visit(bad), 'this device now remembers the progress').toMatchObject({ unlockedStage: 10, stars: 18 });
    expect(await visit(5000), 'two wins, counted once each').toMatchObject({ stars: 21, totalStarsEarned: 29 });
    expect(await visit(1000, (s) => s)).toMatchObject({ stars: 21, totalStarsEarned: 29 });
  },
);

it.each<Answer>([1000, 5000, 'never', 'error'])(
  'a new player keeps the first win when the SDK answers %s',
  async (ms) => {
    portal.clear();
    expect(await visit(ms)).toMatchObject({ unlockedStage: 1, stars: 3, totalStarsEarned: 3 });
    expect(await visit(1000, (s) => s)).toMatchObject({ stars: 3, totalStarsEarned: 3 });
  },
);

it('keeps this device copy when the portal store throws', async () => {
  await visit(1000);
  openPage(1000);
  const sdk = await import('../../src/platform/sdk');
  const sync = await import('../../src/platform/cg-sync');
  void sdk.initSdk(vi.fn(), vi.fn());
  await vi.advanceTimersByTimeAsync(1100);
  vi.spyOn(portal, 'get').mockImplementation(() => {
    throw Error('dataModuleDisabled');
  });
  expect(sync.openCgSave()).toMatchObject({ unlockedStage: 10, stars: 15 });
});

it('joins two saves by the written rule', () => {
  const base = defaultCgSave();
  const bought = { ...win(base), stars: 2, boutique: { ...base.boutique, chandelier: 1 } };
  expect(joinSaves({ base, now: bought, portal: returning }).stars, 'same upgrade is paid once').toBe(15);
  const espresso = { ...win(base), stars: 2, boutique: { ...base.boutique, espresso: 1 } };
  expect(joinSaves({ base, now: espresso, portal: returning }).stars, 'a new upgrade costs its price').toBe(14);
  const today = { ...base, dailyDoneDay: '2026-12-24', dailyStreak: 1 };
  expect(joinSaves({ base, now: today, portal: returning }).dailyStreak).toBe(7);
  const newer = win(returning);
  expect(joinSaves({ base: newer, now: newer, portal: returning }), 'an old portal copy does not win').toEqual(newer);
  const other = { ...base, tag: 'someone else' };
  expect(joinSaves({ base: returning, now: returning, portal: other }), 'accounts do not mix').toEqual(other);
});

it('moves an untouched opening board on, but never takes away a board in progress', () => {
  const fresh = initCgGame(defaultCgSave(), '2026-12-24');
  expect(adoptSave(fresh, returning).spec.wave).toBe(10);
  const tile = fresh.tiles.at(-1)?.uid ?? 0;
  const played = stepCg(fresh, { type: 'pick', tileUid: tile }).state;
  const kept = stepCg(played, { type: 'adoptSave', save: { ...returning, bonus: { undo: 1, magnet: 0, shuffle: 0 } } });
  expect(kept.state).toMatchObject({ tiles: played.tiles, tray: played.tray, runBestStart: 9000 });
  expect(kept.state.charges.undo).toBe(played.charges.undo + 1);
});

it('keeps the daily that waits behind an opening board when the saved game arrives', () => {
  const daily = stepCg(initCgGame(defaultCgSave(), '2026-12-24'), { type: 'startDaily' }).state;
  const played = stepCg(daily, { type: 'booster', id: 'magnet', free: true }).state;
  const back = stepCg(played, { type: 'startStage', stage: 1 }).state;
  const late = stepCg(back, { type: 'adoptSave', save: returning }).state;
  expect(late.spec.wave).toBe(10);
  const again = stepCg(late, { type: 'startDaily' }).state;
  expect(again).toMatchObject({ mode: 'daily', tiles: played.tiles, score: played.score, save: returning });
});

it('a portal that wrongly says it is empty is not written over by a device that has nothing', async () => {
  const truth = portal;
  portal = new Map();
  openPage(1000);
  const sdk = await import('../../src/platform/sdk');
  const sync = await import('../../src/platform/cg-sync');
  void sdk.initSdk(vi.fn(), vi.fn());
  await vi.advanceTimersByTimeAsync(1100);
  const save = sync.bringInPortal(sync.openCgSave());
  expect([...portal.keys()], 'only opening the game writes nothing').toEqual([]);
  portal = truth;
  expect(sync.keepCgSave(win(save))).toMatchObject({ unlockedStage: 10, stars: 15, dailyStreak: 6 });
  expect(stored(portal)).toMatchObject({ unlockedStage: 10, stars: 15 });
});
