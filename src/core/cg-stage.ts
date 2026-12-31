import { hardDeal } from './cg-hard';
import { cgLayoutForStage, dailyLayout, dailySeedFromKey } from './cg-layouts';
import type { CgMode, CgSave, CgState } from './cg-types';
import { isTilePlayable } from './layouts';
import type { LayoutDef } from './layouts';
import { buildBoardFromLayout, ITEM_POOL } from './levels';
import type { BoosterId, Charges, WaveSpec } from './types';

const each = (count: (id: BoosterId) => number): Charges => ({
  undo: count('undo'),
  magnet: count('magnet'),
  shuffle: count('shuffle'),
});
const START = 2;
/** Fewer kinds than their turn would be. A beginner loses stages 2 to 7 about 3 times in 10, stage 8 nearly 5 and the next
 * ones 5 to 6 times. Until December 2026 it was 5 to 6 times from stage 5 on. */
const FIRST_KINDS: Readonly<Partial<Record<number, number>>> = { 1: 6, 4: 8, 5: 6, 6: 7, 7: 7, 8: 9 };
/** Measured on December 30, 2026: a beginner loses the twelve pictures 35 to 52 times in 100, as the one before them. */
const DAILY_MIX = [8, 8, 6] as const;

function specCounts(w: number, mode: CgMode, layout: LayoutDef): readonly [number, number, number] {
  if (mode === 'daily') return DAILY_MIX;
  const kinds = FIRST_KINDS[w] ?? layout.mix?.[0] ?? Math.min(ITEM_POOL.length, 6 + Math.floor(w * 1.1));
  if (layout.mix) return [kinds, layout.mix[1], layout.mix[2]];
  const mystery = w <= 1 ? 0 : Math.min(14, 3 + w);
  const ice = w <= 2 ? 0 : Math.min(10, 1 + w);
  return [kinds, mystery, ice];
}

export const cgLayoutFor = (stage: number, mode: CgMode, dayKey: string): LayoutDef =>
  mode === 'daily' ? dailyLayout(dayKey) : cgLayoutForStage(stage);
export const cgWaveSpec = (stage: number, mode: CgMode, dayKey = ''): WaveSpec =>
  cgSpecOn(cgLayoutFor(stage, mode, dayKey), stage, mode);

export function cgSpecOn(layout: LayoutDef, stage: number, mode: CgMode): WaveSpec {
  const w = Math.max(1, Math.floor(stage));
  const [kinds, mysteryCount, iceCount] = specCounts(w, mode, layout);
  return {
    wave: w,
    layoutId: layout.id,
    layoutName: layout.name,
    upright: layout.upright ?? false,
    cols: layout.cols,
    rows: layout.rows,
    kinds,
    triples: Math.floor(layout.slots.length / 3),
    mysteryCount,
    iceCount,
  };
}

type Deal = ReturnType<typeof buildBoardFromLayout>;
const opensWithMatch = ([tiles]: Deal): boolean => {
  const open = tiles.filter((t) => isTilePlayable(t, tiles)).map((t) => t.kind);
  return open.some((kind) => open.filter((k) => k === kind).length >= 3);
};
/** The first deal with three of a kind in reach. It takes two or three tries, and any deal can be cleared. */
function dealWithStart(layout: LayoutDef, spec: WaveSpec, seed: number): Deal {
  let deal = buildBoardFromLayout(layout.slots, spec, seed, false);
  for (let i = 1; i < 60 && !opensWithMatch(deal); i += 1)
    deal = buildBoardFromLayout(layout.slots, spec, (seed + i * 7919) >>> 0, false);
  return deal;
}

function dealFor(layout: LayoutDef, spec: WaveSpec, seed: number, opts: LoadCgOpts): Deal {
  if (layout.mix || opts.mode === 'daily') return dealWithStart(layout, spec, seed);
  return buildBoardFromLayout(layout.slots, spec, seed, opts.stage === 1);
}

export type LoadCgOpts = Readonly<{ stage: number; mode: CgMode; dayKey: string; seed: number }>;

export function loadCgBoard(save: CgSave, opts: LoadCgOpts): CgState {
  const layout = cgLayoutFor(opts.stage, opts.mode, opts.dayKey);
  const spec = cgSpecOn(layout, opts.stage, opts.mode);
  const rawSeed = opts.mode === 'daily' ? dailySeedFromKey(opts.dayKey) : (opts.seed ^ (opts.stage * 2654435761)) >>> 0;
  const seed = rawSeed > 0 ? rawSeed : 1;
  // Stages that are hard on purpose have their own deals.
  const lost = opts.stage === save.unlockedStage ? save.losses : 0;
  const hard = opts.mode === 'journey' ? hardDeal(opts.stage, seed, lost) : null;
  const [tiles, s1, nextUid] =
    hard === null ? dealFor(layout, spec, seed, opts) : buildBoardFromLayout(layout.slots, spec, hard, false);
  return {
    save,
    mode: opts.mode,
    tab: 'play',
    pendingClear: false,
    parked: null,
    today: opts.dayKey,
    dayKey: opts.dayKey,
    spec,
    tiles,
    tray: [],
    charges: each((id) => START + save.bonus[id]),
    won: each(() => 0),
    score: 0,
    stageFrom: 0,
    runBestStart: save.bestScore,
    beatBestThisRun: false,
    tierIndex: 0,
    combo: 0,
    comboLeft: 0,
    idleSec: 0,
    cleared: 0,
    totalTriples: spec.triples,
    revivesLeft: 1,
    modal: { kind: 'none' },
    adPlaying: false,
    adCooldown: 0,
    seed: s1,
    nextUid,
  };
}

/** Puts the boosters a player arrives with on a new board. What is above the starting and Boutique ones was won. */
export const carry = (board: CgState, charges: Charges, tierIndex: number): CgState => ({
  ...board,
  charges,
  tierIndex,
  won: each((id) => Math.max(0, charges[id] - START - board.save.bonus[id])),
});

/** A new try after a loss. Won boosters come back once, and the scores that paid for them do not pay again. */
export const tryAgain = (board: CgState, lost: CgState): CgState => ({
  ...board,
  won: lost.won,
  tierIndex: lost.tierIndex,
  charges: each((id) => board.charges[id] + lost.won[id]),
});

const plusOne = (s: CgState, id: BoosterId): CgState => ({
  ...s,
  charges: { ...s.charges, [id]: s.charges[id] + 1 },
  won: { ...s.won, [id]: s.won[id] + 1 },
});
/** A booster for reaching a score. One won in the daily also goes to the stage that waits behind it. */
export const winBooster = (s: CgState, id: BoosterId): CgState => ({
  ...plusOne(s, id),
  parked: s.mode === 'daily' && s.parked ? plusOne(s.parked, id) : s.parked,
});

/** Restart Stage in the settings. Nothing was lost, so won boosters already used stay used, and the rest are kept. */
export const startOver = (board: CgState, left: CgState): CgState =>
  carry(
    board,
    each((id) => Math.max(board.charges[id], left.charges[id])),
    left.tierIndex,
  );

/** Only the newest stage counts for the win streak. A stage played again for fun can't break it or feed it. */
export const isNewest = (s: CgState): boolean => s.mode === 'journey' && s.spec.wave === s.save.unlockedStage;

/** The try is over and lost. */
export function endLost(s: CgState): CgState {
  const save = isNewest(s) ? { ...s.save, winStreak: 0, losses: s.save.losses + 1 } : s.save;
  return { ...s, save, modal: lostModal(s) };
}

/** The same stage or daily again from the start. On the first losing card that ends the try. */
export function again(now: CgState): CgState {
  const s = now.modal.kind === 'revive' ? endLost(now) : now;
  const at = { stage: s.spec.wave, mode: s.mode, dayKey: s.dayKey, seed: (s.seed + 7919) >>> 0 };
  const board = loadCgBoard({ ...s.save, runs: s.save.runs + 1 }, at);
  const next = s.modal.kind === 'gameover' ? tryAgain(board, s) : startOver(board, s);
  return { ...next, today: s.today, adCooldown: s.adCooldown, parked: s.parked };
}

function monthLength(year: number, month: number): number {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31;
}
function yesterdayUtc(key: string): string {
  const year = Number(key.slice(0, 4)),
    month = Number(key.slice(5, 7)),
    day = Number(key.slice(8));
  const prevMonth = month === 1 ? 12 : month - 1;
  const y = day === 1 && month === 1 ? year - 1 : year;
  const m = day === 1 ? prevMonth : month;
  const d = day === 1 ? monthLength(year, prevMonth) : day - 1;
  return [String(y).padStart(4, '0'), String(m).padStart(2, '0'), String(d).padStart(2, '0')].join('-');
}

/** One missed day is forgiven, two in a row end a daily streak. */
const reaches = (done: string, day: string): boolean =>
  [yesterdayUtc(day), yesterdayUtc(yesterdayUtc(day))].includes(done);
// The streak today's daily can still extend, or already has.
export const liveStreak = (s: CgState): number =>
  s.save.dailyDoneDay === s.today || reaches(s.save.dailyDoneDay, s.today) ? s.save.dailyStreak : 0;

/** Every third new stage in a row brings a booster, each kind in its turn. */
const STREAK_GIFTS = ['magnet', 'shuffle', 'undo'] as const;
export const nextGift = (streak: number): BoosterId => STREAK_GIFTS[Math.floor(streak / 3) % 3] ?? 'magnet';
export const giftAt = (streak: number): BoosterId | null =>
  streak > 0 && streak % 3 === 0 ? nextGift(streak - 1) : null;
/** The win streak with this stage in it, or nothing if the stage does not count. */
export const streakNow = (s: CgState): number | undefined => (isNewest(s) ? s.save.winStreak + 1 : undefined);

function boostersWon(s: CgState, bonusStars: number): Charges {
  const gift = giftAt(streakNow(s) ?? 0);
  return each((id) => s.save.bonus[id] + Number(id === gift) + Number(id === 'magnet' && bonusStars > 0));
}

type DailyPart = Pick<CgSave, 'dailyDoneDay' | 'dailyStreak' | 'dailyBest'>;
function dailyWon({ save, dayKey }: CgState): DailyPart {
  const streak = reaches(save.dailyDoneDay, dayKey) ? save.dailyStreak + 1 : 1;
  return { dailyDoneDay: dayKey, dailyStreak: streak, dailyBest: Math.max(save.dailyBest, streak) };
}
function stageWon(s: CgState, stars: number): Partial<CgSave> {
  const key = String(s.spec.wave);
  const best = Math.max(s.save.stageStars[key] ?? 0, stars);
  const row = streakNow(s);
  return {
    unlockedStage: Math.max(s.save.unlockedStage, s.spec.wave + 1),
    stageStars: { ...s.save.stageStars, [key]: best },
    ...(row === undefined ? {} : { winStreak: row, losses: 0 }),
  };
}
export const buildClearSave = (s: CgState, stars: number, bonusStars: number): CgSave => ({
  ...s.save,
  ...(s.mode === 'daily' ? {} : stageWon(s, stars)),
  ...(bonusStars > 0 ? dailyWon(s) : {}),
  stars: s.save.stars + stars + bonusStars,
  totalStarsEarned: s.save.totalStarsEarned + stars + bonusStars,
  bonus: boostersWon(s, bonusStars),
});

export const lostModal = (s: CgState): CgState['modal'] => ({
  kind: 'gameover',
  isNewBest: s.score > s.runBestStart && s.score > 0,
  toBest: Math.max(0, s.runBestStart - s.score),
});

export function makeFailModal(s: CgState): CgState['modal'] {
  const toBest = Math.max(0, s.runBestStart - s.score);
  if (s.revivesLeft > 0) return { kind: 'revive', toBest, beatingBest: s.runBestStart > 0 && s.score > s.runBestStart };
  return lostModal(s);
}
