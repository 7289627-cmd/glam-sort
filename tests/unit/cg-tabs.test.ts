import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { adoptSave, joinSaves } from '../../src/core/cg-join';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import { buildClearSave } from '../../src/core/cg-stage';
import type { CgMode, CgSave } from '../../src/core/cg-types';
import type { StationId } from '../../src/core/cg-boutique';
import { CG_SAVE_KEY, defaultCgSave, loadCgSave } from '../../src/platform/cg-save';
import type * as Sync from '../../src/platform/cg-sync';

/*
 * Two tabs of one browser: one device store for both, and a portal that is missing, answers with what is stored
 * now, or answers with what it held when the tab opened (the real SDK may do either).
 */
type Portal = 'none' | 'live' | 'snapshot';
const PORTALS: readonly Portal[] = ['none', 'live', 'snapshot'];
const DAY = '2026-12-25';
const nine: CgSave = {
  ...defaultCgSave(),
  tag: 'mine',
  unlockedStage: 9,
  stars: 14,
  totalStarsEarned: 24,
  bestScore: 9000,
  boutique: { ...defaultCgSave().boutique, chandelier: 2, espresso: 2 },
};

let local: Map<string, string>;
let cloud: Map<string, string>;
let broken: readonly string[];

const win = (save: CgSave, mode: CgMode = 'journey'): CgSave => {
  const board = initCgGame(save, DAY);
  const state = mode === 'daily' ? stepCg(board, { type: 'startDaily', dayKey: DAY }).state : board;
  return buildClearSave(state, 3, mode === 'daily' && save.dailyDoneDay !== DAY ? 5 : 0);
};
const buy = (save: CgSave, id: StationId): CgSave =>
  stepCg(initCgGame(save, DAY), { type: 'upgradeStation', id }).state.save;
const stored = (from = local): CgSave => loadCgSave((k) => from.get(k) ?? null);

function deviceStore(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const guard = (what: string): void => {
    if (broken.includes(what)) throw Error(`${what} is not allowed`);
  };
  return {
    getItem: (k) => {
      guard('read');
      return local.get(k) ?? null;
    },
    setItem: (k, v) => {
      guard('write');
      local.set(k, v);
    },
    removeItem: (k) => void local.delete(k),
  };
}

type Tab = { sync: typeof Sync; play: CgSave };
async function openTab(portal: Portal): Promise<Tab> {
  vi.resetModules();
  const held = portal === 'live' ? cloud : new Map(cloud);
  const setItem = (k: string, v: string): void => {
    held.set(k, v);
    cloud.set(k, v);
  };
  const data = { getItem: (k: string) => held.get(k) ?? null, setItem };
  const CrazyGames = portal === 'none' ? undefined : { SDK: { init: () => Promise.resolve(), data } };
  vi.stubGlobal('window', { CrazyGames, localStorage: deviceStore(), setTimeout, clearTimeout });
  const sdk = await import('../../src/platform/sdk');
  await sdk.initSdk(vi.fn(), vi.fn());
  const sync = await import('../../src/platform/cg-sync');
  return { sync, play: sync.openCgSave() };
}
/** What the player does in this tab, and the save the tab plays on with. */
const act = (tab: Tab, change: (s: CgSave) => CgSave): CgSave => (tab.play = tab.sync.keepCgSave(change(tab.play)));
const mute = (s: CgSave): CgSave => ({ ...s, muted: true });

beforeEach(() => {
  vi.useFakeTimers();
  local = new Map([[CG_SAVE_KEY, JSON.stringify(nine)]]);
  cloud = new Map([[CG_SAVE_KEY, JSON.stringify(nine)]]);
  broken = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(PORTALS)('one tap in an old tab keeps what another tab won and bought (portal: %s)', async (portal) => {
  const [old, busy] = [await openTab(portal), await openTab(portal)];
  act(busy, win);
  act(busy, (s) => buy(s, 'chandelier'));
  const newer = act(busy, win);
  expect(newer).toMatchObject({ unlockedStage: 11, totalStarsEarned: 30, stars: 12 });
  expect(act(old, mute), 'the old tab plays on with it').toEqual({ ...newer, muted: true });
  expect(stored()).toEqual({ ...newer, muted: true });
  if (portal !== 'none') expect(stored(cloud)).toEqual({ ...newer, muted: true });
  expect((await openTab(portal)).play).toEqual({ ...newer, muted: true });
});

it.each(PORTALS)('a first win survives an older tab that never saw it (portal: %s)', async (portal) => {
  local.clear();
  cloud.clear();
  const [old, busy] = [await openTab(portal), await openTab(portal)];
  act(busy, win);
  act(busy, win);
  act(old, mute);
  expect(stored()).toMatchObject({ unlockedStage: 3, stars: 6, totalStarsEarned: 6, muted: true });
  act(old, win);
  act(busy, mute);
  expect(stored()).toMatchObject({ unlockedStage: 4, stars: 9, totalStarsEarned: 9 });
});

it.each(PORTALS)('wins in both tabs all count, however often the tabs take turns (portal: %s)', async (portal) => {
  const tabs = [await openTab(portal), await openTab(portal)];
  for (let i = 0; i < 6; i += 1) for (const tab of tabs) act(tab, win);
  expect(stored()).toMatchObject({ stars: 14 + 36, totalStarsEarned: 24 + 36 });
});

it('spends stars once when both tabs spent the same ones, and never undoes a purchase', async () => {
  const [a, b] = [await openTab('none'), await openTab('none')];
  act(a, (s) => buy(s, 'chandelier'));
  act(b, (s) => buy(s, 'espresso'));
  expect(stored(), 'the first one was paid, the second is no longer covered').toMatchObject({
    stars: 6,
    boutique: { chandelier: 3, espresso: 2 },
    bonus: { undo: 1, shuffle: 0 },
  });
  act(b, (s) => buy(s, 'vanity'));
  act(a, mute);
  expect(stored()).toMatchObject({ stars: 3, boutique: { chandelier: 3, vanity: 1 } });
});

it('a tab that looks first sees the stars and the daily another tab used up', async () => {
  const [a, b] = [await openTab('none'), await openTab('none')];
  act(a, (s) => buy(win(s, 'daily'), 'chandelier'));
  b.play = b.sync.takeNewerSave(b.play);
  expect(b.play).toEqual(a.play);
  expect(b.sync.takeNewerSave(b.play), 'nothing new the second time').toBe(b.play);
  expect(b.play).toMatchObject({ dailyDoneDay: DAY, dailyStreak: 1, stars: 14, bonus: { magnet: 1 } });
  act(b, (s) => win(s, 'daily'));
  expect(stored(), 'the bonus is paid once').toMatchObject({ stars: 17, dailyStreak: 1, bonus: { magnet: 1 } });
});

it.each(['{"unlockedStage":7,"stars":1', '[]', '', '{}', '{"unlockedStage":2,"stars":1}', JSON.stringify(nine)])(
  'progress in play wins over a damaged or outdated stored save: %s',
  async (text) => {
    const tab = await openTab('none');
    const won = act(tab, win);
    local.set(CG_SAVE_KEY, text);
    act(tab, mute);
    expect(stored()).toEqual({ ...won, muted: true });
    const other = await openTab('none');
    act(other, win);
    act(tab, (s) => ({ ...s, muted: false }));
    expect(stored(), 'and nothing is counted twice after that').toMatchObject({ totalStarsEarned: 30, stars: 20 });
  },
);

it.each([['read'], ['write'], ['read', 'write']])('plays on when device storage throws (%s)', async (...what) => {
  const tab = await openTab('live');
  broken = what;
  act(tab, win);
  const other = await openTab('live');
  act(other, win);
  expect(act(tab, mute)).toMatchObject({ unlockedStage: 11, totalStarsEarned: 30, muted: true });
  expect(stored(cloud)).toEqual(tab.play);
  broken = [];
  act(tab, win);
  expect(stored()).toMatchObject({ unlockedStage: 12, totalStarsEarned: 33 });
});

it('two devices on one account both keep their wins, and coming back brings in the other one', async () => {
  const one = await openTab('live');
  const [disk, other] = [local, new Map<string, string>()];
  local = other;
  const two = await openTab('live');
  act(two, win);
  local = disk;
  act(one, win);
  expect(one.play).toMatchObject({ stars: 20, totalStarsEarned: 30 });
  local = other;
  two.play = two.sync.bringInPortal(two.play);
  expect(two.play).toEqual(one.play);
  expect(stored()).toEqual(one.play);
});

it('leaves the save of another account alone', async () => {
  const tab = await openTab('none');
  const theirs = { ...win(win(nine)), tag: 'someone else', unlockedStage: 40 };
  local.set(CG_SAVE_KEY, JSON.stringify(theirs));
  expect(tab.sync.takeNewerSave(tab.play)).toBe(tab.play);
});

it('a board in play stays as it is when a newer save comes in', () => {
  const fresh = initCgGame(nine, DAY);
  const tile = fresh.tiles.at(-1)?.uid ?? 0;
  const played = stepCg(fresh, { type: 'pick', tileUid: tile }).state;
  const newer = buy(win(win(nine)), 'chandelier');
  const kept = adoptSave(played, joinSaves({ base: nine, now: nine, portal: newer }));
  expect(kept).toMatchObject({ tiles: played.tiles, tray: played.tray, spec: played.spec, modal: played.modal });
  expect(kept.save).toEqual(newer);
  expect(kept.charges.undo, 'the booster from the upgrade is there').toBe(played.charges.undo + 1);
});
