import { findTriple, insertGrouped, returnItemToBoard } from './boosters';
import { ensureCgPlayable, revealCgMystery, runCgBooster, shatterCgIce } from './cg-boosters';
import { BOUTIQUE_STATIONS, cgThemeUnlocked, nextUpgradeCost, nextUpgradeReward } from './cg-boutique';
import type { StationId } from './cg-boutique';
import { buildClearSave, cgWaveSpec, loadCgBoard, makeFailModal } from './cg-stage';
import type { CgAction, CgFxEvent, CgSave, CgState, CgStepResult } from './cg-types';
import { COMBO_WINDOW, TRAY_MAX } from './engine';
import { isTilePlayable } from './layouts';
import { tierAt, tierIndexForScore } from './meta';
import type { BoosterId, ItemKind, Tile } from './types';

export { cgWaveSpec };

const AD_COOLDOWN = 150;
const stay = (state: CgState, fx: readonly CgFxEvent[] = []): CgStepResult => ({ state, fx });

export const initCgGame = (save: CgSave, dayKey: string, runSeed = 104729): CgState =>
  loadCgBoard(save, { stage: save.unlockedStage, mode: 'journey', dayKey, seed: runSeed });

export const isCgActivePlay = (s: CgState): boolean => s.tab === 'play' && s.modal.kind === 'none' && !s.adPlaying;

function applyScoreRewards(s: CgState, score: number, fx: CgFxEvent[]): CgState {
  const newBest = !s.beatBestThisRun && s.runBestStart > 0 && score > s.runBestStart;
  if (newBest) fx.push({ kind: 'newBest' });
  const nextTier = tierIndexForScore(score);
  let charges = s.charges;
  for (let i = s.tierIndex; i < nextTier; i += 1) {
    const t = tierAt(i);
    charges = { ...charges, [t.reward]: charges[t.reward] + 1 };
    fx.push({ kind: 'milestone', tier: t.name, booster: t.reward });
  }
  const save: CgSave = { ...s.save, bestScore: Math.max(s.save.bestScore, score) };
  return { ...s, save, charges, score, tierIndex: nextTier, beatBestThisRun: s.beatBestThisRun || newBest };
}

function clearStars(s: CgState): number {
  if (s.revivesLeft > 0 && s.combo >= 2) return 3;
  return s.revivesLeft > 0 ? 2 : 1;
}

function handleStageClear(s: CgState, fx: CgFxEvent[]): CgStepResult {
  const pts = 300 + s.spec.wave * 90;
  const stars = clearStars(s);
  const scored = applyScoreRewards(s, s.score + pts, fx);
  const isDaily = s.mode === 'daily';
  const bonusStars = isDaily && scored.save.dailyDoneDay !== s.dayKey ? 5 : 0;
  const save = buildClearSave(scored, stars, bonusStars);
  const charges = bonusStars > 0 ? { ...scored.charges, magnet: scored.charges.magnet + 1 } : scored.charges;
  fx.push({ kind: 'waveClear', wave: s.spec.wave, pts, stars: stars + bonusStars });
  const modal: CgState['modal'] = {
    kind: 'clear',
    stage: s.spec.wave,
    layoutName: s.spec.layoutName,
    pts,
    stars,
    bonusStars,
    isDaily,
  };
  return stay({ ...scored, save, charges, modal }, fx);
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
  fx.push({ kind: 'pop', item: kind, slots, combo, pts });
  if (next.tiles.length === 0 && next.tray.length === 0) return handleStageClear(next, fx);
  return stay(next, fx);
}

function finalizeCgPick(next: CgState, fx: CgFxEvent[]): CgStepResult {
  const triple = findTriple(next.tray);
  if (triple) return resolveCgMatch(next, triple[0], triple[1], fx);
  const safe = ensureCgPlayable(next.tiles, fx);
  const updated = safe === next.tiles ? next : { ...next, tiles: safe };
  if (updated.tray.length >= TRAY_MAX)
    return stay({ ...updated, modal: makeFailModal(updated) }, [...fx, { kind: 'fail' }]);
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
    pair: tray.filter((t) => t.kind === tile.kind).length === 2,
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
  return {
    ...res,
    state: { ...res.state, charges: { ...res.state.charges, [id]: Math.max(0, res.state.charges[id] - 1) } },
  };
}

function handleNextStage(s: CgState): CgStepResult {
  const nextStage = s.mode === 'daily' ? s.save.unlockedStage : s.spec.wave + 1;
  const fresh = loadCgBoard(s.save, {
    stage: nextStage,
    mode: 'journey',
    dayKey: s.dayKey,
    seed: (s.seed + 7919) >>> 0,
  });
  const wantAd = s.spec.wave >= 2 && s.adCooldown <= 0;
  const carried: CgState = {
    ...fresh,
    charges: s.charges,
    score: s.mode === 'daily' ? 0 : s.score,
    runBestStart: s.runBestStart,
    beatBestThisRun: s.beatBestThisRun,
    tierIndex: s.mode === 'daily' ? 0 : s.tierIndex,
    adCooldown: wantAd ? AD_COOLDOWN : s.adCooldown,
  };
  return wantAd ? { state: carried, fx: [], ad: 'midgame' } : stay(carried);
}

function handleUpgrade(s: CgState, id: StationId): CgStepResult {
  const st = BOUTIQUE_STATIONS.find((x) => x.id === id);
  if (!st) return stay(s);
  const cur = s.save.boutique[id];
  const cost = nextUpgradeCost(st, cur);
  if (cost === null || s.save.stars < cost) return stay(s);
  const reward = nextUpgradeReward(st, cur);
  const nextLv = cur + 1;
  const save: CgSave = {
    ...s.save,
    stars: s.save.stars - cost,
    boutique: { ...s.save.boutique, [id]: nextLv },
    theme: nextLv === 1 ? st.theme : s.save.theme,
  };
  return stay({ ...s, save, charges: { ...s.charges, [reward]: s.charges[reward] + 1 } }, [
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
  startStage: (s, a) =>
    a.type === 'startStage'
      ? stay({
          ...loadCgBoard(s.save, {
            stage: Math.max(1, Math.min(s.save.unlockedStage, a.stage)),
            mode: 'journey',
            dayKey: s.dayKey,
            seed: (s.seed + 3571) >>> 0,
          }),
          charges: s.charges,
          adCooldown: s.adCooldown,
        })
      : stay(s),
  startDaily: (s) =>
    stay({
      ...loadCgBoard(s.save, { stage: 1, mode: 'daily', dayKey: s.dayKey, seed: s.seed }),
      charges: s.charges,
      adCooldown: s.adCooldown,
    }),
  switchTab: (s, a) => (a.type === 'switchTab' ? stay({ ...s, tab: a.tab, modal: { kind: 'none' } }) : stay(s)),
  upgradeStation: (s, a) => (a.type === 'upgradeStation' ? handleUpgrade(s, a.id) : stay(s)),
  revive: (s) => handleRevive(s),
  giveUp: (s) =>
    stay({
      ...s,
      modal: {
        kind: 'gameover',
        isNewBest: s.score > s.runBestStart && s.score > 0,
        toBest: Math.max(0, s.runBestStart - s.score),
      },
    }),
  restart: (s) =>
    stay({
      ...loadCgBoard(
        { ...s.save, runs: s.save.runs + 1 },
        { stage: s.spec.wave, mode: s.mode, dayKey: s.dayKey, seed: (s.seed + 7919) >>> 0 },
      ),
      adCooldown: s.adCooldown,
    }),
  openModal: (s, a) => (a.type === 'openModal' ? stay({ ...s, modal: { kind: a.kind } }) : stay(s)),
  selectTheme: (s, a) =>
    a.type === 'selectTheme' && cgThemeUnlocked(s.save.boutique, a.id)
      ? stay({ ...s, save: { ...s.save, theme: a.id } })
      : stay(s),
  mute: (s) => stay({ ...s, save: { ...s.save, muted: !s.save.muted } }),
  ad: (s, a) => (a.type === 'ad' ? stay({ ...s, adPlaying: a.playing }) : stay(s)),
};

export const stepCg = (s: CgState, a: CgAction): CgStepResult => CG_HANDLERS[a.type](s, a);
