import { findTriple, insertGrouped, returnItemToBoard } from './boosters';
import { ensureCgPlayable, revealCgMystery, runCgBooster, shatterCgIce } from './cg-boosters';
import { BOUTIQUE_STATIONS, cgThemeUnlocked, nextUpgradeCost, nextUpgradeReward } from './cg-boutique';
import type { StationId } from './cg-boutique';
import { adoptSave } from './cg-join';
import {
  again,
  buildClearSave,
  cgWaveSpec,
  endLost,
  loadCgBoard,
  makeFailModal,
  streakNow,
  winBooster,
} from './cg-stage';
import type { CgAction, CgFxEvent, CgSave, CgState, CgStepResult } from './cg-types';
import { COMBO_WINDOW, TRAY_MAX } from './engine';
import { isTilePlayable } from './layouts';
import { tierAt, tierIndexForScore } from './meta';
import type { BoosterId, ItemKind, Tile } from './types';

export { cgWaveSpec };

import { handleNextStage, startDaily, startStage, switchTab, togglePause } from './cg-navigation';
const stay = (state: CgState, fx: readonly CgFxEvent[] = []): CgStepResult => ({ state, fx });

/** The board every new player starts on. A beginner loses it less than 1 time in 100; the next three get harder slowly. */
const FIRST_SEED = 5146885;
const seedFor = (save: CgSave): number => (save.unlockedStage === 1 ? FIRST_SEED : 104729);
export const initCgGame = (save: CgSave, dayKey: string, runSeed = seedFor(save)): CgState =>
  loadCgBoard(save, { stage: save.unlockedStage, mode: 'journey', dayKey, seed: runSeed });

export const isCgActivePlay = (s: CgState): boolean => s.tab === 'play' && s.modal.kind === 'none' && !s.adPlaying;

function applyScoreRewards(s: CgState, score: number, fx: CgFxEvent[]): CgState {
  const newBest = !s.beatBestThisRun && s.runBestStart > 0 && score > s.runBestStart;
  if (newBest) fx.push({ kind: 'newBest' });
  const nextTier = Math.max(s.tierIndex, tierIndexForScore(score));
  let paid = s;
  for (let i = s.tierIndex; i < nextTier; i += 1) {
    const t = tierAt(i);
    paid = winBooster(paid, t.reward);
    fx.push({ kind: 'milestone', tier: t.name, booster: t.reward });
  }
  const save: CgSave = { ...s.save, bestScore: Math.max(s.save.bestScore, score) };
  return { ...paid, save, score, tierIndex: nextTier, beatBestThisRun: s.beatBestThisRun || newBest };
}

function clearStars(s: CgState): number {
  if (s.revivesLeft > 0 && s.combo >= 2) return 3;
  return s.revivesLeft > 0 ? 2 : 1;
}

/** A daily pays once. An older one that is finished after a newer one was already paid pays nothing, but a date from
 * a clock that ran ahead does not count against today. */
function paysDaily(s: CgState): boolean {
  const done = s.save.dailyDoneDay;
  return s.mode === 'daily' && done !== s.dayKey && (done < s.dayKey || s.dayKey === s.today);
}

function handleStageClear(s: CgState, fx: CgFxEvent[]): CgStepResult {
  const stars = clearStars(s);
  const scored = applyScoreRewards(s, s.score + 300 + s.spec.wave * 90, fx);
  const pts = scored.score - s.stageFrom;
  const isDaily = s.mode === 'daily';
  const bonusStars = paysDaily(scored) ? 5 : 0;
  const save = buildClearSave(scored, stars, bonusStars);
  const more = (id: BoosterId): number => scored.charges[id] + save.bonus[id] - scored.save.bonus[id];
  const charges = { undo: more('undo'), magnet: more('magnet'), shuffle: more('shuffle') };
  const streak = streakNow(scored);
  fx.push({ kind: 'waveClear', wave: s.spec.wave, pts, stars: stars + bonusStars });
  const modal: CgState['modal'] = {
    kind: 'clear',
    stage: s.spec.wave,
    layoutName: s.spec.layoutName,
    pts,
    stars,
    bonusStars,
    isDaily,
    ...(streak === undefined ? {} : { streak }),
  };
  return stay({ ...scored, save, charges, modal, pendingClear: true }, fx);
}

function resolveCgMatch(s: CgState, kind: ItemKind, slots: readonly number[], fx: CgFxEvent[]): CgStepResult {
  const combo = s.combo + 1;
  const pts = 60 * Math.min(8, combo);
  const tray = s.tray.filter((_, i) => !slots.includes(i));
  const thawed = ensureCgPlayable(shatterCgIce(s.tiles, 2, fx), fx);
  const base: CgState = {
    ...s,
    tiles: thawed,
    tray,
    combo,
    comboLeft: COMBO_WINDOW,
    cleared: s.cleared + 1,
    idleSec: 0,
  };
  const next = applyScoreRewards(base, s.score + pts, fx);
  fx.push({ kind: 'pop', item: kind, slots, combo, pts, last: next.totalTriples - next.cleared === 1 });
  if (next.tiles.length === 0 && next.tray.length === 0) return handleStageClear(next, fx);
  return stay(next, fx);
}

const loseOrAsk = (s: CgState): CgState => (s.revivesLeft > 0 ? { ...s, modal: makeFailModal(s) } : endLost(s));
function finalizeCgPick(next: CgState, fx: CgFxEvent[]): CgStepResult {
  const triple = findTriple(next.tray);
  if (triple) return resolveCgMatch(next, triple[0], triple[1], fx);
  const safe = ensureCgPlayable(next.tiles, fx);
  const updated = safe === next.tiles ? next : { ...next, tiles: safe };
  if (updated.tray.length >= TRAY_MAX) return stay(loseOrAsk(updated), [...fx, { kind: 'fail' }]);
  if (updated.tray.length === TRAY_MAX - 1) fx.push({ kind: 'warn' });
  return stay(updated, fx);
}

function handlePick(s: CgState, tileUid: number): CgStepResult {
  if (!isCgActivePlay(s) || s.tray.length >= TRAY_MAX) return stay(s);
  const tile = s.tiles.find((t) => t.uid === tileUid);
  if (!tile || !isTilePlayable(tile, s.tiles)) return stay(s);
  const fx: CgFxEvent[] = [];
  const [tray, toSlot] = insertGrouped(s.tray, {
    uid: tile.uid,
    kind: tile.kind,
    originX: tile.x,
    originY: tile.y,
    originZ: tile.z,
  });
  fx.push({
    kind: 'fly',
    item: tile.kind,
    fromUid: tile.uid,
    toSlot,
    nth: tray.filter((t) => t.kind === tile.kind).length,
  });
  const remaining = revealCgMystery(
    s.tiles.filter((t) => t.uid !== tileUid),
    fx,
  );
  return finalizeCgPick({ ...s, tiles: remaining, tray, idleSec: 0 }, fx);
}

function handleBooster(s: CgState, id: BoosterId, free: boolean): CgStepResult {
  if (!isCgActivePlay(s) || (!free && s.charges[id] <= 0)) return stay(s);
  const res = runCgBooster({ ...s, idleSec: 0 }, id, resolveCgMatch);
  if (!res) return stay(s);
  if (free) return res;
  const bank = res.state.save.bonus;
  const save =
    s.charges[id] <= s.save.bonus[id] ? { ...res.state.save, bonus: { ...bank, [id]: bank[id] - 1 } } : res.state.save;
  return {
    ...res,
    state: { ...res.state, save, charges: { ...res.state.charges, [id]: Math.max(0, res.state.charges[id] - 1) } },
  };
}

/** The price is the one on the button. Bought in another tab meanwhile? Then the next level costs more: ask again. */
function handleUpgrade(s: CgState, id: StationId, price?: number): CgStepResult {
  const st = BOUTIQUE_STATIONS.find((x) => x.id === id);
  if (!st) return stay(s);
  const cur = s.save.boutique[id];
  const cost = nextUpgradeCost(st, cur);
  if (cost === null || s.save.stars < cost || (price ?? cost) !== cost) return stay(s);
  const reward = nextUpgradeReward(st, cur);
  const nextLv = cur + 1;
  const save: CgSave = {
    ...s.save,
    bonus: { ...s.save.bonus, [reward]: s.save.bonus[reward] + 1 },
    stars: s.save.stars - cost,
    boutique: { ...s.save.boutique, [id]: nextLv },
    theme: nextLv === 1 ? st.theme : s.save.theme,
  };
  const modal: CgState['modal'] = s.modal.kind === 'clear' ? { ...s.modal, bought: id } : s.modal;
  return stay({ ...s, save, modal, charges: { ...s.charges, [reward]: s.charges[reward] + 1 } }, [
    { kind: 'upgrade', stationId: id, tier: nextLv, booster: reward },
  ]);
}

function handleRevive(s: CgState): CgStepResult {
  if (s.modal.kind !== 'revive' || s.revivesLeft <= 0) return stay(s);
  let tiles: readonly Tile[] = s.tiles;
  for (const t of s.tray.slice(-3)) tiles = returnItemToBoard(tiles, t);
  return stay({ ...s, tiles, tray: s.tray.slice(0, -3), revivesLeft: 0, idleSec: 0, modal: { kind: 'none' } }, [
    { kind: 'undo' },
  ]);
}

function handleTick(s: CgState, dt: number): CgStepResult {
  const adCooldown = Math.max(0, s.adCooldown - dt);
  if (!isCgActivePlay(s)) return stay({ ...s, adCooldown });
  const comboLeft = Math.max(0, s.comboLeft - dt);
  return stay({
    ...s,
    adCooldown,
    combo: comboLeft > 0 ? s.combo : 0,
    comboLeft,
    idleSec: Math.min(10, s.idleSec + dt),
  });
}

const CG_HANDLERS: Readonly<Record<CgAction['type'], (s: CgState, a: CgAction) => CgStepResult>> = {
  tick: (s, a) => (a.type === 'tick' ? handleTick(s, a.dt) : stay(s)),
  pick: (s, a) => (a.type === 'pick' ? handlePick(s, a.tileUid) : stay(s)),
  booster: (s, a) => (a.type === 'booster' ? handleBooster(s, a.id, a.free === true) : stay(s)),
  nextStage: (s) => handleNextStage(s),
  startStage: (s, a) => (a.type === 'startStage' ? startStage(s, a.stage) : stay(s)),
  refreshDay: (s, a) => (a.type === 'refreshDay' ? stay({ ...s, today: a.dayKey }) : stay(s)),
  startDaily: (s, a) => (a.type === 'startDaily' ? startDaily(s, a.dayKey ?? s.today) : stay(s)),
  switchTab: (s, a) => (a.type === 'switchTab' ? switchTab(s, a.tab) : stay(s)),
  upgradeStation: (s, a) => (a.type === 'upgradeStation' ? handleUpgrade(s, a.id, a.price) : stay(s)),
  revive: (s) => handleRevive(s),
  restart: (s) => stay(again(s)),
  openModal: (s, a) => (a.type === 'openModal' ? togglePause(s, a.kind) : stay(s)),
  selectTheme: (s, a) =>
    a.type === 'selectTheme' && cgThemeUnlocked(s.save.boutique, a.id)
      ? stay({ ...s, save: { ...s.save, theme: a.id } })
      : stay(s),
  audio: (s, a) =>
    a.type === 'audio' ? stay({ ...s, save: { ...s.save, [a.channel]: !s.save[a.channel] } }) : stay(s),
  mute: (s) => stay({ ...s, save: { ...s.save, muted: !s.save.muted } }),
  adoptSave: (s, a) => (a.type === 'adoptSave' ? stay(adoptSave(s, a.save)) : stay(s)),
  ad: (s, a) => (a.type === 'ad' ? stay({ ...s, adPlaying: a.playing }) : stay(s)),
};

export const stepCg = (s: CgState, a: CgAction): CgStepResult => CG_HANDLERS[a.type](s, a);
