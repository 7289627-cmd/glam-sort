import { cgLayoutForStage, DAILY_LAYOUT, dailySeedFromKey } from './cg-layouts';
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
/** Stage 4 has two kinds fewer than its turn would be: with 10 a beginner lost it 4 times in 10, twice as often as stage 2. */
const FIRST_KINDS: Readonly<Partial<Record<number, number>>> = { 1: 6, 4: 8 };

function specCounts(w: number, mode: CgMode, layout: LayoutDef): readonly [number, number, number] {
  if (mode === 'daily') return [12, 8, 6];
  if (layout.mix) return layout.mix;
  const kinds = FIRST_KINDS[w] ?? Math.min(ITEM_POOL.length, 6 + Math.floor(w * 1.1));
  const mystery = w <= 1 ? 0 : Math.min(14, 3 + w);
  const ice = w <= 2 ? 0 : Math.min(10, 1 + w);
  return [kinds, mystery, ice];
}

export const cgWaveSpec = (stage: number, mode: CgMode): WaveSpec =>
  cgSpecOn(mode === 'daily' ? DAILY_LAYOUT : cgLayoutForStage(stage), stage, mode);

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

export type LoadCgOpts = Readonly<{ stage: number; mode: CgMode; dayKey: string; seed: number }>;

export function loadCgBoard(save: CgSave, opts: LoadCgOpts): CgState {
  const spec = cgWaveSpec(opts.stage, opts.mode);
  const layout = opts.mode === 'daily' ? DAILY_LAYOUT : cgLayoutForStage(opts.stage);
  const rawSeed = opts.mode === 'daily' ? dailySeedFromKey(opts.dayKey) : (opts.seed ^ (opts.stage * 2654435761)) >>> 0;
  const seed = rawSeed > 0 ? rawSeed : 1;
  const pinLatte = opts.mode === 'journey' && opts.stage === 1;
  const [tiles, s1, nextUid] = layout.mix
    ? dealWithStart(layout, spec, seed)
    : buildBoardFromLayout(layout.slots, spec, seed, pinLatte);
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

/** The same stage or daily again from the start. */
export function again(s: CgState): CgState {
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

// The streak today's daily can still extend, or already has. A missed day ends it.
export const liveStreak = (s: CgState): number =>
  [s.today, yesterdayUtc(s.today)].includes(s.save.dailyDoneDay) ? s.save.dailyStreak : 0;

export function buildClearSave(s: CgState, stars: number, bonusStars: number): CgSave {
  const streak = s.save.dailyDoneDay === yesterdayUtc(s.dayKey) ? s.save.dailyStreak + 1 : 1;
  const isDaily = s.mode === 'daily';
  const key = String(s.spec.wave);
  const bestForStage = Math.max(s.save.stageStars[key] ?? 0, stars);
  return {
    ...s.save,
    unlockedStage: isDaily ? s.save.unlockedStage : Math.max(s.save.unlockedStage, s.spec.wave + 1),
    stageStars: isDaily ? s.save.stageStars : { ...s.save.stageStars, [key]: bestForStage },
    stars: s.save.stars + stars + bonusStars,
    totalStarsEarned: s.save.totalStarsEarned + stars + bonusStars,
    dailyDoneDay: bonusStars > 0 ? s.dayKey : s.save.dailyDoneDay,
    bonus: bonusStars > 0 ? { ...s.save.bonus, magnet: s.save.bonus.magnet + 1 } : s.save.bonus,
    dailyStreak: bonusStars > 0 ? streak : s.save.dailyStreak,
  };
}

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
