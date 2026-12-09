import { findTriple, insertGrouped, returnItemToCells, runBooster } from './boosters';
import { allItems, buildBoard, DAILY_SPEC, levelSpec } from './levels';
import {
  dateSeed,
  finishStage,
  handleBuyBooster,
  handleClaimDaily,
  handleDoubleChest,
  handleOpenStarChest,
  handleSelectTheme,
  streakCoinMult,
  streakStartCharge,
} from './meta';
import type { Action, BoosterId, Cell, FxEvent, GameState, ItemKind, SaveState, StepResult } from './types';

export const TRAY_MAX = 7;
export const COMBO_WINDOW = 7.0;
export const CHARGE_MAX = 5;
const AD_COOLDOWN = 150;

const stay = (state: GameState, fx: readonly FxEvent[] = []): StepResult => ({ state, fx });

function loadBoard(
  save: SaveState,
  level: number,
  wave: 1 | 2 | 3,
  opts: Readonly<{ showMap?: boolean; daily?: boolean; today: string }>,
): GameState {
  const dailyMode = opts.daily === true;
  const spec = dailyMode ? DAILY_SPEC : levelSpec(level, wave);
  const seed = dailyMode ? dateSeed(opts.today) : ((level * 3 + wave) * 2654435761) >>> 0;
  const [cells, s1, nextUid] = buildBoard(spec, seed, dailyMode ? 1 : wave);
  return {
    save,
    spec,
    wave: dailyMode ? 3 : wave,
    dailyMode,
    today: opts.today,
    cells,
    tray: [],
    score: 0,
    combo: 0,
    comboLeft: 0,
    charge: streakStartCharge(save.winStreak),
    idleSec: 0,
    cleared: 0,
    totalTriples: spec.triples,
    revived: false,
    modal: opts.showMap === true ? { kind: 'map' } : { kind: 'none' },
    adPlaying: false,
    adCooldown: 0,
    seed: s1,
    nextUid,
  };
}

export const initGame = (save: SaveState, today = '2026-01-01'): GameState =>
  loadBoard(save, save.level, 1, { showMap: true, today });
export const isActivePlay = (s: GameState): boolean => s.modal.kind === 'none' && !s.adPlaying;

function applyCharge(save: SaveState, charge: number, fx: FxEvent[]): readonly [SaveState, number] {
  if (charge < CHARGE_MAX) return [save, charge];
  fx.push({ kind: 'bonusMagnet' });
  const charges = { ...save.charges, magnet: save.charges.magnet + 1 };
  return [{ ...save, charges }, charge - CHARGE_MAX];
}

function nextWave(s: GameState, fx: FxEvent[]): StepResult {
  const w: 2 | 3 = s.wave === 1 ? 2 : 3;
  const score = s.score + 250;
  const save: SaveState = { ...s.save, bestScore: Math.max(s.save.bestScore, score), coins: s.save.coins + 25 };
  const fresh = loadBoard(save, s.spec.level, w, { today: s.today });
  fx.push({ kind: 'boardClear', wave: s.wave, pts: 250 });
  return stay(
    {
      ...fresh,
      score,
      combo: s.combo,
      comboLeft: COMBO_WINDOW,
      charge: Math.max(s.charge, streakStartCharge(save.winStreak)),
      revived: s.revived,
      adCooldown: s.adCooldown,
    },
    fx,
  );
}

function resolveAfterMatch(s: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]): StepResult {
  const combo = s.combo + 1;
  const mult = Math.min(8, combo);
  const pts = 60 * mult;
  const coins = Math.round((8 + mult * 3) * streakCoinMult(s.save.winStreak));
  const score = s.score + pts;
  const baseSave: SaveState = { ...s.save, bestScore: Math.max(s.save.bestScore, score), coins: s.save.coins + coins };
  const [save, charge] = applyCharge(baseSave, s.charge + 1, fx);
  const tray = s.tray.filter((_, i) => !slots.includes(i));
  const next: GameState = {
    ...s,
    save,
    tray,
    score,
    combo,
    comboLeft: COMBO_WINDOW,
    charge,
    cleared: s.cleared + 1,
    idleSec: 0,
  };
  fx.push({ kind: 'pop', item: kind, slots, combo, pts, coins });
  if (allItems(s.cells).length === 0 && tray.length === 0) {
    return !s.dailyMode && s.wave < 3 ? nextWave(next, fx) : finishStage(next, s.save.bestScore, fx);
  }
  return stay(next, fx);
}

function finalizePick(next: GameState, fx: FxEvent[]): StepResult {
  const triple = findTriple(next.tray);
  if (triple) return resolveAfterMatch(next, triple[0], triple[1], fx);
  if (next.tray.length >= TRAY_MAX) {
    fx.push({ kind: 'fail' });
    return stay({ ...next, modal: { kind: 'revive' } }, fx);
  }
  if (next.tray.length === TRAY_MAX - 1) fx.push({ kind: 'warn' });
  return stay(next, fx);
}

function handlePick(s: GameState, cellId: number): StepResult {
  if (!isActivePlay(s) || s.tray.length >= TRAY_MAX) return stay(s);
  const cell = s.cells[cellId];
  const item = cell?.stack[0];
  if (!cell || !item) return stay(s);
  const rest = cell.stack.slice(1);
  const cells = s.cells.map((c) => (c.id === cellId ? { ...c, stack: rest } : c));
  const [tray, toSlot] = insertGrouped(s.tray, { uid: item.uid, kind: item.kind, fromCell: cellId });
  const pair = tray.filter((t) => t.kind === item.kind).length === 2;
  const fx: FxEvent[] = [{ kind: 'fly', item: item.kind, fromCell: cellId, toSlot, pair }];
  let score = s.score;
  let save = s.save;
  if (rest.length > 0) fx.push({ kind: 'reveal', cellId });
  else {
    score += 50;
    save = { ...save, bestScore: Math.max(save.bestScore, score), coins: save.coins + 5 };
    fx.push({ kind: 'cellClear', cellId });
  }
  return finalizePick({ ...s, save, cells, tray, score, idleSec: 0 }, fx);
}

function handleBooster(s: GameState, id: BoosterId, free: boolean): StepResult {
  if (!isActivePlay(s) || (!free && s.save.charges[id] <= 0)) return stay(s);
  const res = runBooster({ ...s, idleSec: 0 }, id, resolveAfterMatch);
  if (!res) return stay(s);
  if (free) return res;
  const charges = { ...res.state.save.charges, [id]: Math.max(0, res.state.save.charges[id] - 1) };
  return { ...res, state: { ...res.state, save: { ...res.state.save, charges } } };
}

function handleRevive(s: GameState): StepResult {
  if (s.modal.kind !== 'revive') return stay(s);
  const rescued = s.tray.slice(-3);
  const tray = s.tray.slice(0, Math.max(0, s.tray.length - 3));
  let cells: readonly Cell[] = s.cells;
  for (const t of rescued) cells = returnItemToCells(cells, t);
  return stay({ ...s, cells, tray, revived: true, idleSec: 0, modal: { kind: 'none' } }, [{ kind: 'undo' }]);
}

function handleRestart(s: GameState): StepResult {
  const save = s.modal.kind === 'revive' ? { ...s.save, winStreak: 0 } : s.save;
  const lv = s.spec.level > 0 ? s.spec.level : s.save.level;
  return stay(loadBoard(save, lv, 1, { daily: s.dailyMode, today: s.today }));
}

const canResumeFresh = (s: GameState, target: number): boolean =>
  !s.dailyMode && target === s.spec.level && s.wave === 1 && s.cleared === 0 && s.tray.length === 0;

function handleStart(s: GameState, level?: number, daily?: boolean): StepResult {
  if (daily === true) return stay(loadBoard(s.save, s.save.level, 1, { daily: true, today: s.today }));
  const valid = level !== undefined && level >= 1 && level <= s.save.level;
  const target = valid ? level : s.save.level;
  if (canResumeFresh(s, target)) return stay({ ...s, modal: { kind: 'none' }, idleSec: 0 });
  return stay(loadBoard(s.save, target, 1, { today: s.today }));
}

function handleNextLevel(s: GameState): StepResult {
  const wantAd = !s.dailyMode && s.spec.level >= 2 && s.adCooldown <= 0;
  const nextLv = s.dailyMode ? s.save.level : s.spec.level + 1;
  const next = loadBoard(s.save, nextLv, 1, { today: s.today });
  return wantAd
    ? { state: { ...next, score: s.score, adCooldown: AD_COOLDOWN }, fx: [], ad: 'midgame' }
    : stay({ ...next, score: s.score });
}

function handleTick(s: GameState, dt: number): StepResult {
  const adCooldown = Math.max(0, s.adCooldown - dt);
  if (!isActivePlay(s)) return stay({ ...s, adCooldown });
  const comboLeft = Math.max(0, s.comboLeft - dt);
  return stay({
    ...s,
    adCooldown,
    combo: comboLeft > 0 ? s.combo : 0,
    comboLeft,
    idleSec: Math.min(10, s.idleSec + dt),
  });
}

const HANDLERS: Readonly<Record<Action['type'], (s: GameState, a: Action) => StepResult>> = {
  tick: (s, a) => (a.type === 'tick' ? handleTick(s, a.dt) : stay(s)),
  start: (s, a) => (a.type === 'start' ? handleStart(s, a.level, a.daily) : stay(s)),
  openModal: (s, a) => (a.type === 'openModal' ? stay({ ...s, modal: { kind: a.kind } }) : stay(s)),
  pick: (s, a) => (a.type === 'pick' ? handlePick(s, a.cellId) : stay(s)),
  booster: (s, a) => (a.type === 'booster' ? handleBooster(s, a.id, a.free === true) : stay(s)),
  buyBooster: (s, a) => (a.type === 'buyBooster' ? handleBuyBooster(s, a.id) : stay(s)),
  selectTheme: (s, a) => (a.type === 'selectTheme' ? handleSelectTheme(s, a.id) : stay(s)),
  openStarChest: (s) => handleOpenStarChest(s),
  doubleChest: (s) => handleDoubleChest(s),
  claimDaily: (s, a) => (a.type === 'claimDaily' ? handleClaimDaily(s, a.doubled === true) : stay(s)),
  revive: (s) => handleRevive(s),
  doubleCoins: (s) => {
    if (s.modal.kind !== 'win' || s.modal.doubled) return stay(s);
    const save = { ...s.save, coins: s.save.coins + s.modal.coins };
    return stay({ ...s, save, modal: { ...s.modal, coins: s.modal.coins * 2, doubled: true } }, [{ kind: 'win' }]);
  },
  nextLevel: (s) => handleNextLevel(s),
  restart: (s) => handleRestart(s),
  pause: (s, a) => (a.type === 'pause' ? stay({ ...s, modal: a.on ? { kind: 'pause' } : { kind: 'none' } }) : stay(s)),
  mute: (s) => stay({ ...s, save: { ...s.save, muted: !s.save.muted } }),
  ad: (s, a) => (a.type === 'ad' ? stay({ ...s, adPlaying: a.playing }) : stay(s)),
};

export const step = (s: GameState, a: Action): StepResult => HANDLERS[a.type](s, a);
