import { cgLayoutForStage, DAILY_LAYOUT, dailySeedFromKey } from './cg-layouts';
import type { CgMode, CgSave, CgState } from './cg-types';
import { buildBoardFromLayout, ITEM_POOL } from './levels';
import type { Charges, WaveSpec } from './types';

const START_CHARGES: Charges = { undo: 2, magnet: 2, shuffle: 2 };

function specCounts(w: number, mode: CgMode): readonly [number, number, number] {
  if (mode === 'daily') return [12, 8, 6];
  const kinds = w === 1 ? 6 : Math.min(ITEM_POOL.length, 6 + Math.floor(w * 1.1));
  const mystery = w <= 1 ? 0 : Math.min(14, 3 + w);
  const ice = w <= 2 ? 0 : Math.min(10, 1 + w);
  return [kinds, mystery, ice];
}

export function cgWaveSpec(stage: number, mode: CgMode): WaveSpec {
  const layout = mode === 'daily' ? DAILY_LAYOUT : cgLayoutForStage(stage);
  const w = Math.max(1, Math.floor(stage));
  const [kinds, mysteryCount, iceCount] = specCounts(w, mode);
  return {
    wave: w,
    layoutId: layout.id,
    layoutName: layout.name,
    cols: layout.cols,
    rows: layout.rows,
    kinds,
    triples: Math.floor(layout.slots.length / 3),
    mysteryCount,
    iceCount,
  };
}

export type LoadCgOpts = Readonly<{ stage: number; mode: CgMode; dayKey: string; seed: number }>;

export function loadCgBoard(save: CgSave, opts: LoadCgOpts): CgState {
  const spec = cgWaveSpec(opts.stage, opts.mode);
  const layout = opts.mode === 'daily' ? DAILY_LAYOUT : cgLayoutForStage(opts.stage);
  const rawSeed = opts.mode === 'daily' ? dailySeedFromKey(opts.dayKey) : (opts.seed ^ (opts.stage * 2654435761)) >>> 0;
  const seed = rawSeed > 0 ? rawSeed : 1;
  const pinLatte = opts.mode === 'journey' && opts.stage === 1;
  const [tiles, s1, nextUid] = buildBoardFromLayout(layout.slots, spec, seed, pinLatte);
  return {
    save,
    mode: opts.mode,
    tab: 'play',
    pendingClear: false,
    today: opts.dayKey,
    dayKey: opts.dayKey,
    spec,
    tiles,
    tray: [],
    charges: {
      undo: START_CHARGES.undo + save.bonus.undo,
      magnet: START_CHARGES.magnet + save.bonus.magnet,
      shuffle: START_CHARGES.shuffle + save.bonus.shuffle,
    },
    score: 0,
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
    dailyDoneDay: isDaily ? s.dayKey : s.save.dailyDoneDay,
    bonus: bonusStars > 0 ? { ...s.save.bonus, magnet: s.save.bonus.magnet + 1 } : s.save.bonus,
    dailyStreak: bonusStars > 0 ? streak : s.save.dailyStreak,
  };
}

export function makeFailModal(s: CgState): CgState['modal'] {
  const toBest = s.runBestStart > s.score ? s.runBestStart - s.score : 0;
  if (s.revivesLeft > 0) return { kind: 'revive', toBest, beatingBest: s.runBestStart > 0 && s.score > s.runBestStart };
  return { kind: 'gameover', isNewBest: s.score > s.runBestStart && s.score > 0, toBest };
}
