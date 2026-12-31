import { vi } from 'vitest';
import { BOUTIQUE_STATIONS } from '../../src/core/cg-boutique';
import { initCgGame, stepCg } from '../../src/core/cg-engine';
import { buildClearSave, giftAt, streakNow } from '../../src/core/cg-stage';
import type { CgSave, CgState } from '../../src/core/cg-types';
import type { BoosterId } from '../../src/core/types';
import { CG_SAVE_KEY, defaultCgSave, loadCgSave } from '../../src/platform/cg-save';
import type * as Sync from '../../src/platform/cg-sync';
import type * as Sdk from '../../src/platform/sdk';

/*
 * Two devices that share one portal save, and a record of what really happened. Each page load sees the portal
 * save as it was when the page opened, like the real SDK, so two open pages can write over each other.
 * With one disk for both they are two tabs of one browser, and those must never write over each other. Tabs are
 * tried with that portal and with one that always answers with the newest save.
 */
export type Roll = (n: number) => number;
/** Called after every sync with the save it gave and the copies that went into it. */
export type Watch = (after: CgSave, copies: readonly CgSave[], note: string) => void;
export type Device = {
  sync: typeof Sync;
  sdk: typeof Sdk;
  disk: Map<string, string>;
  /** What the portal answers on this page. undefined: not asked yet. An empty account stays empty too. */
  view: string | null | undefined;
  play: CgSave;
  arrive: (() => void) | null;
  timers: (() => void)[];
  open: boolean;
};
const freshWorld = {
  live: false,
  tabs: false,
  cloud: '',
  readFails: false,
  writeFails: false,
  full: [''],
  earned: 0,
  gifts: { undo: 0, magnet: 0, shuffle: 0 },
  used: { undo: 0, magnet: 0, shuffle: 0 },
  tiers: new Set<string>(),
};
export const BOOSTERS: readonly BoosterId[] = ['undo', 'magnet', 'shuffle'];
const BASE_KEY = 'glam_sort_cg_base_v9';
const board = initCgGame(defaultCgSave(), '2026-12-24');
export let world = structuredClone(freshWorld);
export const devices: Device[] = [];
let who: Device | undefined;
let watch: Watch = () => undefined;

/** mulberry32: the same numbers for the same seed, every time. */
export function dice(seed: number): Roll {
  let a = seed;
  return (n) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

const parse = (raw: string | null | undefined): CgSave => loadCgSave(() => raw ?? null);

const portalStore = (d: Device): Pick<Storage, 'getItem' | 'setItem'> => ({
  getItem: () => {
    if (world.readFails) throw Error('data module is not ready');
    if (world.live || d.view === undefined) d.view = world.cloud === '' ? null : world.cloud;
    return d.view;
  },
  setItem: (_, v) => {
    if (world.writeFails) throw Error('over the size limit');
    d.view = v;
    world.cloud = v;
  },
});
const localStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
  getItem: (k) => who?.disk.get(k) ?? null,
  setItem: (k, v) => {
    if (world.full.includes(k)) throw Error('QuotaExceededError');
    who?.disk.set(k, v);
  },
  removeItem: (k) => void who?.disk.delete(k),
};

export async function buildDevices(onSync: Watch, tabs = false): Promise<void> {
  watch = onSync;
  freshWorld.tabs = tabs;
  devices.length = 0;
  const [first, second] = [new Map<string, string>(), new Map<string, string>()];
  const setTimeout = (run: () => void): number => who?.timers.push(run) ?? 0;
  vi.stubGlobal('window', { localStorage, setTimeout, clearTimeout: () => undefined });
  for (const disk of [first, tabs ? first : second]) {
    vi.resetModules();
    const sdk = await import('../../src/platform/sdk');
    const sync = await import('../../src/platform/cg-sync');
    devices.push({ sync, sdk, disk, view: undefined, play: defaultCgSave(), arrive: null, timers: [], open: false });
  }
}

export function startOver(live = false): void {
  world = { ...structuredClone(freshWorld), live };
  for (const d of devices) {
    d.disk.clear();
    Object.assign(d, { play: defaultCgSave(), open: false, arrive: null, timers: [] });
  }
}

/** Runs a sync and shows it with this device's copy and, if it could be read, the portal's. */
export function act(d: Device, sync: () => CgSave, mine: CgSave, note: string): void {
  who = d;
  const portal = d.sdk.readPortal(CG_SAVE_KEY);
  const copies = [mine, ...(world.tabs ? [parse(d.disk.get(CG_SAVE_KEY))] : [])];
  d.play = sync();
  watch(d.play, portal === undefined ? copies : [...copies, parse(portal)], note);
}

export async function reload(d: Device, slow: boolean, note: string): Promise<void> {
  who = d;
  Object.assign(d, { view: undefined, timers: [], arrive: null, open: true });
  if (!world.readFails) portalStore(d).getItem('');
  const arrival = slow ? new Promise<void>((resolve) => (d.arrive = resolve)) : Promise.resolve();
  Object.assign(window, { CrazyGames: { SDK: { init: () => arrival, data: portalStore(d) } } });
  const join = (): void => act(d, () => d.sync.bringInPortal(d.play), d.play, `${note}, late`);
  const start = d.sdk.initSdk(vi.fn(), vi.fn(), join);
  if (slow) d.timers.splice(0).forEach((run) => run());
  await start;
  d.timers = [];
  act(d, () => d.sync.openCgSave(join), parse(d.disk.get(CG_SAVE_KEY)), `${note}, open`);
}

function win(d: Device, roll: Roll): CgSave {
  const daily = roll(5) === 0;
  const [stars, extra] = [1 + roll(3), daily ? 5 : 0];
  world.earned += stars + extra;
  world.gifts.magnet += Number(daily);
  const spec = { ...board.spec, wave: roll(3) === 0 ? 1 + roll(d.play.unlockedStage) : d.play.unlockedStage };
  const save = { ...d.play, bestScore: Math.max(d.play.bestScore, 30 * roll(9999)) };
  const s: CgState = { ...board, spec, save, mode: daily ? 'daily' : 'journey' };
  const gift = giftAt(streakNow(s) ?? 0);
  if (gift !== null) world.gifts[gift] += 1;
  return buildClearSave(s, stars, extra);
}
function buy(d: Device, roll: Roll): CgSave {
  const id = BOUTIQUE_STATIONS[roll(BOUTIQUE_STATIONS.length)]?.id ?? 'crown';
  const res = stepCg({ ...board, save: d.play }, { type: 'upgradeStation', id });
  for (const ev of res.fx) if (ev.kind === 'upgrade') world.tiers.add(`${ev.stationId}${ev.tier}:${ev.booster}`);
  return res.state.save;
}
function spendBooster(d: Device, roll: Roll): CgSave {
  const id = BOOSTERS[roll(3)] ?? 'undo';
  if (d.play.bonus[id] === 0) return d.play;
  world.used[id] += 1;
  return { ...d.play, bonus: { ...d.play.bonus, [id]: d.play.bonus[id] - 1 } };
}

/** Time passes: a slow SDK arrives, or the next try at a failed read is due. */
export async function wait(d: Device): Promise<void> {
  who = d;
  d.arrive?.();
  d.arrive = null;
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
  d.timers.splice(0).forEach((run) => run());
}

function newWeather(roll: Roll, rough: boolean): void {
  world.readFails = roll(3) === 0;
  world.writeFails = roll(3) === 0;
  const full = [[], [], [BASE_KEY], [BASE_KEY, CG_SAVE_KEY]][roll(4)] ?? [];
  if (rough) world.full = full;
}

function closePages(): void {
  for (const page of devices) page.open = false;
}

/** What a player does on an open page. */
async function playOn(d: Device, pick: number, roll: Roll, note: string): Promise<void> {
  if (pick === 3) return wait(d);
  // The game looks for a newer save before every move. Now and then that comes too late.
  if (world.tabs && roll(4) > 0) act(d, () => d.sync.takeNewerSave(d.play), d.play, `${note}, look`);
  const after = ([win, buy, buy, spendBooster][pick - 4] ?? win)(d, roll);
  if (after !== d.play) act(d, () => d.sync.keepCgSave(after), after, `${note}, save`);
}

/** One thing happens. In a rough history device storage can fill up and both pages can be open at once. */
export async function happen(roll: Roll, rough: boolean, note: string): Promise<void> {
  const d = devices[roll(2)];
  if (!d) return;
  const pick = roll(10);
  if (pick === 0) {
    newWeather(roll, rough);
  } else if (d.open && pick > 2) {
    await playOn(d, pick, roll, note);
  } else {
    if (!world.tabs && (!rough || roll(4) > 0)) closePages();
    await reload(d, roll(3) === 0, note);
  }
}
