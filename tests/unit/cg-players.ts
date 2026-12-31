import { initCgGame, stepCg } from '../../src/core/cg-engine';
import type { CgState } from '../../src/core/cg-types';
import { blockedUidSet } from '../../src/core/layouts';
import { nextRand } from '../../src/core/levels';
import type { Tile } from '../../src/core/types';
import { defaultCgSave } from '../../src/platform/cg-save';

/*
 * Three made-up players for measuring how hard a board is. They play with the real rules, tap by tap, and use no
 * booster and no Continue. They know only what the screen shows: a "?" tile stays a "?" until it turns over.
 */
export type Player = 'careless' | 'careful' | 'expert';
export const PLAYERS: readonly Player[] = ['careless', 'careful', 'expert'];

/** What a player sees and how lucky they are at this tap. */
type Look = Readonly<{
  open: readonly Tile[];
  tiles: readonly Tile[];
  held: ReadonlyMap<string, number>;
  luck: number;
  size: number;
}>;
const count = (all: Iterable<string>): Map<string, number> => {
  const m = new Map<string, number>();
  for (const k of all) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
};
const best = (tiles: readonly Tile[], score: (t: Tile) => number): Tile | undefined => {
  let top: Tile | undefined;
  let most = -Infinity;
  for (const t of tiles) {
    const s = score(t);
    if (s > most) [top, most] = [t, s];
  }
  return top;
};

/** Sees which tiles look alike, but every sixth tap goes anywhere, and a full tray comes as a surprise. */
function careless({ open, held, luck }: Look): Tile | undefined {
  if (luck < 1 / 6) return open[Math.floor(luck * 6 * open.length)];
  const seen = count(open.map((t) => t.kind));
  return best(open, (t) => (held.get(t.kind) ?? 0) * 3 + (seen.get(t.kind) ?? 0));
}

/** Finishes sets that lie open, then pairs, and starts a new kind only with what most of it is open. Digs, never plans. */
function careful({ open, held, luck, size, tiles }: Look): Tile | undefined {
  const seen = count(open.map((t) => t.kind));
  const nudge = (t: Tile): number => ((t.uid * 7919 * luck) % 1) * 0.5;
  return best(open, (t) => {
    const have = held.get(t.kind) ?? 0;
    const whole = have + (seen.get(t.kind) ?? 0) >= 3 ? 40 + have * 10 : 0;
    const room = have === 0 && size >= 4 ? -20 : 0;
    const frees = tiles.filter((u) => u.z < t.z && Math.abs(u.x - t.x) < 2 && Math.abs(u.y - t.y) < 2).length;
    return whole + room + have * 6 + (seen.get(t.kind) ?? 0) * 2 + frees + nudge(t);
  });
}

/** Everything that has to go before this tile can be taken, with the tile itself. */
function dig(t: Tile, tiles: readonly Tile[]): ReadonlySet<Tile> {
  const way = new Set([t]);
  for (const at of way)
    for (const u of tiles) if (u.z > at.z && Math.abs(u.x - at.x) < 2 && Math.abs(u.y - at.y) < 2) way.add(u);
  return way;
}

/** Thinks of every set as a whole: what must be moved for it, and how full the tray is afterwards. */
function expert(look: Look): Tile | undefined {
  const { open, held, tiles, luck } = look;
  const known = tiles.filter((t) => !t.mystery);
  const ways = new Map(known.map((t) => [t, dig(t, tiles)]));
  let plan: ReadonlySet<Tile> = new Set();
  let cost = Infinity;
  for (const kind of new Set(known.map((t) => t.kind))) {
    const need = 3 - (held.get(kind) ?? 0);
    const near = known
      .filter((t) => t.kind === kind)
      .sort((a, b) => (ways.get(a)?.size ?? 0) - (ways.get(b)?.size ?? 0));
    const all = new Set(near.slice(0, need).flatMap((t) => [...(ways.get(t) ?? [])]));
    if (near.length < need) continue;
    const price = priceOf(all, held);
    if (price < cost) [plan, cost] = [all, price];
  }
  const steps = open.filter((t) => plan.has(t));
  return cost > 9 || steps.length === 0 ? careful({ ...look, luck }) : careful({ ...look, open: steps });
}
function priceOf(plan: ReadonlySet<Tile>, held: ReadonlyMap<string, number>): number {
  const after = new Map(held);
  let left = 0;
  for (const t of plan) {
    if (t.ice) return Infinity;
    if (t.mystery) left += 1;
    else after.set(t.kind, (after.get(t.kind) ?? 0) + 1);
  }
  for (const n of after.values()) left += n % 3;
  return left + plan.size / 100;
}
const BRAIN: Readonly<Record<Player, (look: Look) => Tile | undefined>> = { careless, careful, expert };

const openTiles = (s: CgState): readonly Tile[] => {
  const blocked = blockedUidSet(s.tiles);
  return s.tiles.filter((t) => !t.ice && !blocked.has(t.uid));
};

/** The tile this player takes now. */
export function choose(s: CgState, player: Player, luck: number): number {
  const held = count(s.tray.map((t) => t.kind));
  return BRAIN[player]({ open: openTiles(s), tiles: s.tiles, held, luck, size: s.tray.length })?.uid ?? 0;
}
export type Try = Readonly<{ won: boolean; matches: number }>;
/** One try from the first tap until the stage is cleared or the tray is full. */
export function play(start: CgState, player: Player, seed: number): Try {
  let s = start;
  let dice = seed;
  while (s.modal.kind === 'none') {
    const [luck, next] = nextRand(dice);
    dice = next;
    const tileUid = choose(s, player, luck);
    if (tileUid === 0) throw Error(`Stage ${s.spec.wave} is stuck`);
    s = stepCg(s, { type: 'pick', tileUid }).state;
  }
  return { won: s.modal.kind === 'clear', matches: s.cleared };
}

/** The stage as its n-th player gets it. */
export const boardOf = (stage: number, n: number): CgState =>
  initCgGame({ ...defaultCgSave(), unlockedStage: stage }, '2026-12-25', 9973 * n);

/** Clears a board in the order it was built in, the way that always exists. */
export function followsThrough(start: CgState): boolean {
  let s = start;
  for (let uid = 1; uid <= start.tiles.length; uid += 1) s = stepCg(s, { type: 'pick', tileUid: uid }).state;
  return s.modal.kind === 'clear';
}
