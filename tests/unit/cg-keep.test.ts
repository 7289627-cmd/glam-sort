import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import { joinSaves } from '../../src/core/cg-join';
import type { CgSave } from '../../src/core/cg-types';
import { CG_SAVE_KEY, defaultCgSave, loadCgSave } from '../../src/platform/cg-save';
import type * as Sync from '../../src/platform/cg-sync';

const BASE_KEY = 'glam_sort_cg_base_v9';
const five: CgSave = { ...defaultCgSave(), tag: 'mine', unlockedStage: 5, stars: 12, totalStarsEarned: 12 };
const buy = (save: CgSave): CgSave =>
  stepCg(initCgGame(save, '2026-12-24'), { type: 'upgradeStation', id: 'chandelier' }).state.save;

let portal: Map<string, string>;
let local: Map<string, string>;
let down: boolean;
let full: readonly string[];
const stored = (from: Map<string, string>): CgSave => loadCgSave((k) => from.get(k) ?? null);

/** Opens the page with an SDK that is ready at once, so only the two stores matter. */
async function openPage(): Promise<typeof Sync> {
  vi.resetModules();
  const getItem = (k: string): string | null => {
    if (down) throw Error('data module is not ready');
    return portal.get(k) ?? null;
  };
  const setItem = (k: string, v: string): void => {
    if (full.includes(k)) throw Error('QuotaExceededError');
    local.set(k, v);
  };
  const data = { getItem, setItem: (k: string, v: string) => void portal.set(k, v) };
  vi.stubGlobal('window', {
    CrazyGames: { SDK: { init: () => Promise.resolve(), data } },
    localStorage: { getItem: (k: string) => local.get(k) ?? null, setItem, removeItem: (k: string) => local.delete(k) },
    setTimeout,
    clearTimeout,
  });
  const sdk = await import('../../src/platform/sdk');
  await sdk.initSdk(vi.fn(), vi.fn());
  return import('../../src/platform/cg-sync');
}

beforeEach(() => {
  vi.useFakeTimers();
  portal = new Map([[CG_SAVE_KEY, JSON.stringify(five)]]);
  local = new Map();
  down = false;
  full = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('never writes over a portal save it could not read', async () => {
  down = true;
  const sync = await openPage();
  const opened = sync.openCgSave();
  down = false;
  sync.keepCgSave({ ...opened, muted: true });
  expect(stored(portal)).toMatchObject({ unlockedStage: 5, stars: 12, totalStarsEarned: 12, muted: true });
});

it('adds nothing when the last common copy is missing and cannot be stored', async () => {
  local.set(CG_SAVE_KEY, JSON.stringify(five));
  full = [BASE_KEY];
  for (const visit of [1, 2, 3])
    expect((await openPage()).openCgSave(), `visit ${visit}`).toMatchObject({ stars: 12, totalStarsEarned: 12 });
});

it('gives one booster for one paid upgrade, wherever it was bought', () => {
  const bought = buy(five);
  const once = { stars: 11, boutique: { chandelier: 1 }, bonus: { undo: 0, magnet: 1, shuffle: 0 } };
  expect(joinSaves({ base: bought, now: bought, portal: five }), 'the portal copy is older').toMatchObject(once);
  expect(joinSaves({ base: five, now: bought, portal: bought }), 'bought on both devices').toMatchObject(once);
});

it('tries a failed read again by itself, and gives up after three times', async () => {
  down = true;
  const sync = await openPage();
  const retry = vi.fn(() => void sync.bringInPortal(defaultCgSave()));
  sync.openCgSave(retry);
  await vi.advanceTimersByTimeAsync(1000);
  expect(retry).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(retry).toHaveBeenCalledTimes(3);
  expect(stored(portal), 'and never writes without a read').toEqual(five);
  sync.openCgSave(retry);
  down = false;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(retry, 'one good read is enough').toHaveBeenCalledTimes(4);
  expect(stored(local)).toEqual(five);
});

it('does not disturb a game that opens before the SDK is there', async () => {
  const sync = await openPage();
  Reflect.deleteProperty(window, 'CrazyGames');
  await (await import('../../src/platform/sdk')).initSdk(vi.fn(), vi.fn());
  const retry = vi.fn();
  sync.openCgSave(retry);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(retry).not.toHaveBeenCalled();
});

it('does not give an upgrade away when both devices spent the same stars', () => {
  const [vanity, crown] = [
    { ...five.boutique, vanity: 1 },
    { ...five.boutique, handbag: 2, crown: 1 },
  ];
  const here: CgSave = { ...five, stars: 9, boutique: vanity, theme: 'champagne', bonus: { ...five.bonus, undo: 1 } };
  const there = { ...five, stars: 1, boutique: crown };
  const joined = joinSaves({ base: five, now: here, portal: there });
  expect(joined, 'one star is left, a vanity costs three').toMatchObject({
    stars: 1,
    boutique: crown,
    theme: 'velvet',
  });
  expect(joined.bonus.undo, 'its booster goes with it').toBe(0);
});

// Written by the released version (88ccb59) and by 35b00be, after four stages, a daily and two upgrades.
const OLD = `{"bonus":{"undo":1,"magnet":2,"shuffle":0},"v":9,"bestScore":19380,"unlockedStage":5,"stageStars":{"1":3,"2":3,"3":3,"4":3},"stars":18,"totalStarsEarned":20,"boutique":{"chandelier":1,"espresso":1,"perfume":0,"handbag":0,"vanity":0,"crown":0},"dailyDoneDay":"2026-12-23","dailyStreak":1,"theme":"rose","muted":false,"runs":0}`;
it.each([
  ['the released version', OLD],
  ['35b00be', OLD.replace('"muted"', '"musicOff":false,"effectsOff":false,"muted"')],
])('opens a save from %s with everything in it, on the portal and on the device', async (_, text) => {
  const all: unknown = JSON.parse(text);
  portal.set(CG_SAVE_KEY, text);
  const opened = (await openPage()).openCgSave();
  expect(opened).toMatchObject({ ...Object(all) });
  expect((await openPage()).openCgSave()).toEqual(opened);
  portal.clear();
  local = new Map([[CG_SAVE_KEY, text]]);
  expect((await openPage()).openCgSave(), 'only on the device').toMatchObject({ ...Object(all) });
  expect(stored(portal)).toMatchObject({ ...Object(all) });
  portal.set(CG_SAVE_KEY, text);
  local = new Map([[CG_SAVE_KEY, text]]);
  expect((await openPage()).openCgSave(), 'the same on both').toMatchObject({ ...Object(all) });
});
