import { findTriple, insertGrouped, returnItemToBoard, revealUnblockedMystery, runBooster } from './boosters';
import { isTileBlocked, isTilePlayable } from './layouts';
import { buildBoard, waveSpec } from './levels';
import { themeUnlocked, tierAt, tierIndexForScore } from './meta';
import type { Action, BoosterId, Charges, FxEvent, GameState, ItemKind, SaveState, StepResult, Tile } from './types';

export const TRAY_MAX = 7;
export const COMBO_WINDOW = 6.5;
const AD_COOLDOWN = 150;
const START_CHARGES: Charges = { undo: 1, magnet: 1, shuffle: 1 };

const stay = (state: GameState, fx: readonly FxEvent[] = []): StepResult => ({ state, fx });

function loadWave(save: SaveState, wave: number, runSeed: number): GameState {
  const spec = waveSpec(wave);
  const rawSeed = (runSeed ^ (wave * 2654435761)) >>> 0;
  const seed = rawSeed > 0 ? rawSeed : 1;
  const [tiles, s1, nextUid] = buildBoard(spec, seed);
  return {
    save,
    spec,
    tiles,
    tray: [],
    charges: START_CHARGES,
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

export const initGame = (save: SaveState, runSeed = 104729, instantPlay = false): GameState => ({
  ...loadWave(save, 1, runSeed),
  modal: instantPlay ? { kind: 'none' } : { kind: 'title' },
});
export const isActivePlay = (s: GameState): boolean => s.modal.kind === 'none' && !s.adPlaying;

function shatterIceTiles(tiles: readonly Tile[], count: number, fx: FxEvent[]): readonly Tile[] {
  const iced = tiles.filter((t) => t.ice);
  if (iced.length === 0) return tiles;
  const ordered = [...iced].sort((a, b) => {
    const ab = isTileBlocked(a, tiles) ? 1 : 0;
    const bb = isTileBlocked(b, tiles) ? 1 : 0;
    return ab !== bb ? ab - bb : b.z - a.z;
  });
  const victims = new Set(ordered.slice(0, count).map((t) => t.uid));
  if (victims.size > 0) fx.push({ kind: 'iceShatter', tileUids: [...victims] });
  return tiles.map((t) => (victims.has(t.uid) ? { ...t, ice: false } : t));
}

function ensurePlayableBoard(tiles: readonly Tile[], fx: FxEvent[]): readonly Tile[] {
  if (tiles.length === 0 || tiles.some((t) => isTilePlayable(t, tiles))) return tiles;
  const openIced = tiles.filter((t) => t.ice && !isTileBlocked(t, tiles));
  if (openIced.length === 0) return tiles;
  const ids = new Set(openIced.map((t) => t.uid));
  fx.push({ kind: 'iceShatter', tileUids: [...ids] });
  return tiles.map((t) => (ids.has(t.uid) ? { ...t, ice: false } : t));
}

function applyScoreRewards(s: GameState, score: number, fx: FxEvent[]): GameState {
  const newBest = !s.beatBestThisRun && s.runBestStart > 0 && score > s.runBestStart;
  if (newBest) fx.push({ kind: 'newBest' });
  const nextTier = tierIndexForScore(score);
  let charges = s.charges;
  for (let i = s.tierIndex; i < nextTier; i += 1) {
    const t = tierAt(i);
    charges = { ...charges, [t.reward]: charges[t.reward] + 1 };
    fx.push({ kind: 'milestone', tier: t.name, booster: t.reward });
  }
  const save: SaveState = {
    ...s.save,
    bestScore: Math.max(s.save.bestScore, score),
    bestWave: Math.max(s.save.bestWave, s.spec.wave),
  };
  return {
    ...s,
    save,
    charges,
    score,
    tierIndex: nextTier,
    beatBestThisRun: s.beatBestThisRun || newBest,
  };
}

function starsForClear(s: GameState): number {
  if (s.revivesLeft > 0 && s.combo >= 2) return 3;
  return s.revivesLeft > 0 ? 2 : 1;
}

function advanceWave(s: GameState, fx: FxEvent[]): StepResult {
  const wavePts = 220 + s.spec.wave * 70;
  const stars = starsForClear(s);
  const scored = applyScoreRewards(s, s.score + wavePts, fx);
  const nextWave = s.spec.wave + 1;
  const save: SaveState = {
    ...scored.save,
    bestWave: Math.max(scored.save.bestWave, nextWave),
    stars: scored.save.stars + stars,
  };
  const fresh = loadWave(save, nextWave, s.seed);
  fx.push({ kind: 'waveClear', wave: s.spec.wave, pts: wavePts, stars });
  return stay(
    {
      ...fresh,
      charges: scored.charges,
      score: scored.score,
      runBestStart: scored.runBestStart,
      beatBestThisRun: scored.beatBestThisRun,
      tierIndex: scored.tierIndex,
      combo: scored.combo,
      comboLeft: COMBO_WINDOW,
      revivesLeft: scored.revivesLeft,
      adCooldown: scored.adCooldown,
    },
    fx,
  );
}

function resolveAfterMatch(s: GameState, kind: ItemKind, slots: readonly number[], fx: FxEvent[]): StepResult {
  const combo = s.combo + 1;
  const mult = Math.min(8, combo);
  const pts = 60 * mult;
  const tray = s.tray.filter((_, i) => !slots.includes(i));
  const thawed = ensurePlayableBoard(shatterIceTiles(s.tiles, 2, fx), fx);
  const base: GameState = {
    ...s,
    tiles: thawed,
    tray,
    combo,
    comboLeft: COMBO_WINDOW,
    cleared: s.cleared + 1,
    idleSec: 0,
  };
  const next = applyScoreRewards(base, s.score + pts, fx);
  fx.push({ kind: 'pop', item: kind, slots, combo, pts });
  if (next.tiles.length === 0 && next.tray.length === 0) return advanceWave(next, fx);
  return stay(next, fx);
}

function failModal(s: GameState): GameState['modal'] {
  const toBest = s.runBestStart > s.score ? s.runBestStart - s.score : 0;
  const beatingBest = s.runBestStart > 0 && s.score > s.runBestStart;
  if (s.revivesLeft > 0) return { kind: 'revive', toBest, beatingBest };
  return { kind: 'gameover', isNewBest: s.score > s.runBestStart && s.score > 0, toBest };
}

function finalizePick(next: GameState, fx: FxEvent[]): StepResult {
  const triple = findTriple(next.tray);
  if (triple) return resolveAfterMatch(next, triple[0], triple[1], fx);
  const safeTiles = ensurePlayableBoard(next.tiles, fx);
  const updated = safeTiles === next.tiles ? next : { ...next, tiles: safeTiles };
  if (updated.tray.length >= TRAY_MAX) {
    fx.push({ kind: 'fail' });
    return stay({ ...updated, modal: failModal(updated) }, fx);
  }
  if (updated.tray.length === TRAY_MAX - 1) fx.push({ kind: 'warn' });
  return stay(updated, fx);
}

function handlePick(s: GameState, tileUid: number): StepResult {
  if (!isActivePlay(s) || s.tray.length >= TRAY_MAX) return stay(s);
  const tile = s.tiles.find((t) => t.uid === tileUid);
  if (!tile || !isTilePlayable(tile, s.tiles)) return stay(s);
  const fx: FxEvent[] = [];
  const trayItem = { uid: tile.uid, kind: tile.kind, originX: tile.x, originY: tile.y, originZ: tile.z };
  const [tray, toSlot] = insertGrouped(s.tray, trayItem);
  const pair = tray.filter((t) => t.kind === tile.kind).length === 2;
  fx.push({ kind: 'fly', item: tile.kind, fromUid: tile.uid, toSlot, pair });
  const remaining = revealUnblockedMystery(
    s.tiles.filter((t) => t.uid !== tileUid),
    fx,
  );
  return finalizePick({ ...s, tiles: remaining, tray, idleSec: 0 }, fx);
}

function handleBooster(s: GameState, id: BoosterId, free: boolean): StepResult {
  if (!isActivePlay(s) || (!free && s.charges[id] <= 0)) return stay(s);
  const res = runBooster({ ...s, idleSec: 0 }, id, resolveAfterMatch);
  if (!res) return stay(s);
  if (free) return res;
  const charges = { ...res.state.charges, [id]: Math.max(0, res.state.charges[id] - 1) };
  return { ...res, state: { ...res.state, charges } };
}

function handleRevive(s: GameState): StepResult {
  if (s.modal.kind !== 'revive' || s.revivesLeft <= 0) return stay(s);
  const rescued = s.tray.slice(-3);
  const tray = s.tray.slice(0, Math.max(0, s.tray.length - 3));
  let tiles: readonly Tile[] = s.tiles;
  for (const t of rescued) tiles = returnItemToBoard(tiles, t);
  return stay({ ...s, tiles, tray, revivesLeft: s.revivesLeft - 1, idleSec: 0, modal: { kind: 'none' } }, [
    { kind: 'undo' },
  ]);
}

function handleRestart(s: GameState): StepResult {
  const wantAd = s.spec.wave >= 2 && s.adCooldown <= 0;
  const save: SaveState = { ...s.save, runs: s.save.runs + 1 };
  const fresh = loadWave(save, 1, (s.seed + 7919) >>> 0);
  return wantAd ? { state: { ...fresh, adCooldown: AD_COOLDOWN }, fx: [], ad: 'midgame' } : stay(fresh);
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
  play: (s) => stay({ ...s, modal: { kind: 'none' }, idleSec: 0 }),
  pick: (s, a) => (a.type === 'pick' ? handlePick(s, a.tileUid) : stay(s)),
  booster: (s, a) => (a.type === 'booster' ? handleBooster(s, a.id, a.free === true) : stay(s)),
  revive: (s) => handleRevive(s),
  giveUp: (s) => {
    const toBest = s.runBestStart > s.score ? s.runBestStart - s.score : 0;
    const isNewBest = s.score > s.runBestStart && s.score > 0;
    return stay({ ...s, modal: { kind: 'gameover', isNewBest, toBest } });
  },
  restart: (s) => handleRestart(s),
  openModal: (s, a) => (a.type === 'openModal' ? stay({ ...s, modal: { kind: a.kind } }) : stay(s)),
  selectTheme: (s, a) => {
    if (a.type !== 'selectTheme' || !themeUnlocked(s.save, a.id)) return stay(s);
    return stay({ ...s, save: { ...s.save, theme: a.id } });
  },
  mute: (s) => stay({ ...s, save: { ...s.save, muted: !s.save.muted } }),
  ad: (s, a) => (a.type === 'ad' ? stay({ ...s, adPlaying: a.playing }) : stay(s)),
};

export const step = (s: GameState, a: Action): StepResult => HANDLERS[a.type](s, a);
