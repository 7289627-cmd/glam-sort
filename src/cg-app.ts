import { isStationId } from './core/cg-boutique';
import { initCgGame, isCgActivePlay, stepCg } from './core/cg-engine';
import type { CgAction, CgFxEvent, CgState, CgTab } from './core/cg-types';
import { isTilePlayable } from './core/layouts';
import type { BoosterId, ThemeId } from './core/types';
import { loadCgSave, storeCgSave } from './platform/cg-save';
import * as sdk from './platform/sdk';
import { patchCgHudLive, syncCgApp } from './view/cg-ui';
import { emitFx, emitTileSparkle, emitUpgradeFx, mountFxCanvas, preloadItems, tickFx } from './view/fx';
import * as sfx from './view/sound';

const KEY_BOOSTER: Readonly<Record<string, BoosterId>> = { z: 'undo', m: 'magnet', s: 'shuffle' };
const utcDayKey = (): string => new Date().toISOString().slice(0, 10);
const asBooster = (v: string): BoosterId | null => (v === 'undo' || v === 'magnet' || v === 'shuffle' ? v : null);
const asTab = (v: string): CgTab | null => (v === 'play' || v === 'map' || v === 'boutique' ? v : null);
const themes: readonly ThemeId[] = ['velvet', 'rose', 'sapphire', 'emerald', 'champagne', 'berry'];

type CgRt = {
  state: CgState;
  uiRoot: HTMLDivElement;
  lastRender: string;
  lastBoardSig: string;
  shownScore: number;
  glintTimer: number;
  glintCursor: number;
};
function pulseEl(root: HTMLElement, sel: string, cls: string, ms: number): void {
  const el = root.querySelector(sel);
  if (!(el instanceof HTMLElement)) return;
  el.classList.remove(cls);
  el.getBoundingClientRect();
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), ms);
}
const renderKey = (s: CgState): string =>
  JSON.stringify([
    s.today,
    s.mode,
    s.tab,
    s.spec.wave,
    s.tiles,
    s.tray,
    s.charges,
    s.combo,
    s.tierIndex,
    s.idleSec >= 4,
    s.cleared,
    s.modal,
    s.save,
    sdk.canRewarded(),
  ]);
function paintCg(rt: CgRt): void {
  const k = renderKey(rt.state);
  if (k === rt.lastRender) {
    patchCgHudLive(rt.uiRoot, rt.state, rt.shownScore);
    return;
  }
  rt.lastRender = k;
  const bSig = `${rt.state.mode}:${rt.state.spec.wave}:${rt.state.save.runs}`;
  const deal = rt.state.tab === 'play' && rt.state.modal.kind === 'none' && bSig !== rt.lastBoardSig;
  if (rt.state.tab === 'play') rt.lastBoardSig = bSig;
  syncCgApp(rt.uiRoot, rt.state, { canAd: sdk.canRewarded(), shownScore: rt.shownScore, deal });
}
function handleCgFx(rt: CgRt, fx: readonly CgFxEvent[]): void {
  for (const ev of fx) {
    if (ev.kind === 'upgrade') {
      emitUpgradeFx(ev.stationId, ev.tier, ev.booster);
      sfx.playFxSound({ kind: 'milestone', tier: `T${ev.tier}`, booster: ev.booster });
      sdk.happytime();
      continue;
    }
    emitFx([ev]);
    sfx.playFxSound(ev);
    if (ev.kind === 'pop') {
      pulseEl(rt.uiRoot, '.cg-tabletop', ev.combo >= 3 ? 'shake-big' : 'shake', 220);
      pulseEl(rt.uiRoot, '.cg-score-num', 'bump', 200);
    } else if (ev.kind === 'waveClear' || ev.kind === 'newBest') {
      sdk.happytime();
    }
  }
}
function dispatchCg(rt: CgRt, a: CgAction): void {
  const prevSave = rt.state.save;
  const res = stepCg(rt.state, a);
  rt.state = res.state;
  if (rt.state.score < rt.shownScore) rt.shownScore = rt.state.score;
  if (rt.state.save !== prevSave) {
    sfx.setUserMuted(rt.state.save.muted);
    storeCgSave(sdk.writeData, rt.state.save);
  }
  const active = isCgActivePlay(rt.state);
  sfx.setAdMuted(rt.state.adPlaying);
  sdk.setLive(active && !document.hidden);
  sfx.setBgmActive(active && !document.hidden);
  if (res.fx.length > 0) handleCgFx(rt, res.fx);
  if (res.ad === 'midgame') void sdk.requestAd('midgame', (playing) => dispatchCg(rt, { type: 'ad', playing }));
  paintCg(rt);
}

async function runRewarded(rt: CgRt, onDone: () => void): Promise<void> {
  const out = await sdk.requestAd('rewarded', (playing) => dispatchCg(rt, { type: 'ad', playing }));
  if (out === 'finished') onDone();
}

function triggerBooster(rt: CgRt, arg: string): void {
  if (!isCgActivePlay(rt.state)) return;
  const id = asBooster(arg);
  if (id === null) return;
  if (rt.state.charges[id] > 0) dispatchCg(rt, { type: 'booster', id });
  else if (sdk.canRewarded()) void runRewarded(rt, () => dispatchCg(rt, { type: 'booster', id, free: true }));
}

function buildActionMap(rt: CgRt): Readonly<Record<string, (el: HTMLElement) => void>> {
  return {
    booster: (el) => triggerBooster(rt, el.dataset['arg'] ?? ''),
    nextStage: () => dispatchCg(rt, { type: 'nextStage' }),
    startStage: (el) => dispatchCg(rt, { type: 'startStage', stage: Number(el.dataset['arg'] ?? 1) }),
    startDaily: () => dispatchCg(rt, { type: 'startDaily', dayKey: utcDayKey() }),
    switchTab: (el) => {
      const tab = asTab(el.dataset['arg'] ?? '');
      if (tab !== null) dispatchCg(rt, { type: 'switchTab', tab });
    },
    upgradeStation: (el) => {
      const id = el.dataset['arg'] ?? '';
      if (isStationId(id)) dispatchCg(rt, { type: 'upgradeStation', id });
    },
    reviveAd: () => void runRewarded(rt, () => dispatchCg(rt, { type: 'revive' })),
    reviveFree: () => dispatchCg(rt, { type: 'revive' }),
    giveUp: () => dispatchCg(rt, { type: 'giveUp' }),
    restart: () => dispatchCg(rt, { type: 'restart' }),
    pause: () => dispatchCg(rt, { type: 'openModal', kind: 'pause' }),
    resume: () => dispatchCg(rt, { type: 'openModal', kind: 'none' }),
    selectTheme: (el) => {
      const id = themes.find((theme) => theme === el.dataset['arg']);
      if (id !== undefined) dispatchCg(rt, { type: 'selectTheme', id });
    },
    mute: () => dispatchCg(rt, { type: 'mute' }),
  };
}
function bindCgEvents(rt: CgRt): void {
  const acts = buildActionMap(rt);
  rt.uiRoot.addEventListener('pointerdown', (e) => {
    sfx.unlockAudio();
    if (!e.isPrimary || e.button !== 0) return;
    const el = e.target instanceof Element ? e.target.closest('[data-act="pick"]') : null;
    if (!(el instanceof HTMLElement)) return;
    e.preventDefault();
    dispatchCg(rt, { type: 'pick', tileUid: Number(el.dataset['tile'] ?? 0) });
  });
  rt.uiRoot.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-act]') : null;
    if (!(el instanceof HTMLElement)) return;
    const act = el.dataset['act'] ?? '';
    if (act === 'pick') return;
    sfx.unlockAudio();
    if (act !== 'booster') sfx.playUiClick();
    acts[act]?.(el);
  });
  window.addEventListener('keydown', (e) => onCgKey(rt, e));
  document.addEventListener('visibilitychange', () => dispatchCg(rt, { type: 'refreshDay', dayKey: utcDayKey() }));
}

const hasModifier = (e: KeyboardEvent): boolean => e.metaKey || e.ctrlKey || e.altKey;
const canPause = (s: CgState): boolean => isCgActivePlay(s) || s.modal.kind === 'pause';
function onCgKey(rt: CgRt, e: KeyboardEvent): void {
  if (hasModifier(e)) return;
  if (e.key === 'Escape' && canPause(rt.state)) {
    dispatchCg(rt, { type: 'openModal', kind: rt.state.modal.kind === 'pause' ? 'none' : 'pause' });
    return;
  }
  if (e.key === ' ' && rt.state.modal.kind === 'clear') {
    e.preventDefault();
    dispatchCg(rt, { type: 'nextStage' });
    return;
  }
  const b = KEY_BOOSTER[e.key.toLowerCase()];
  if (b !== undefined) triggerBooster(rt, b);
}
function tickGlint(rt: CgRt, dt: number): void {
  if (!isCgActivePlay(rt.state) || (rt.glintTimer -= dt) > 0) return;
  rt.glintTimer = 3.4;
  const open = rt.state.tiles.filter((t) => !t.mystery && isTilePlayable(t, rt.state.tiles));
  if (open.length === 0) return;
  rt.glintCursor = (rt.glintCursor + 5) % open.length;
  const pick = open[rt.glintCursor];
  if (pick) emitTileSparkle(pick.uid);
}
function startCgLoop(rt: CgRt): void {
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (dt > 0) {
      if (rt.shownScore < rt.state.score) {
        const diff = rt.state.score - rt.shownScore;
        rt.shownScore = Math.min(rt.state.score, rt.shownScore + Math.max(120, diff * 8) * dt);
      }
      tickGlint(rt, dt);
      dispatchCg(rt, { type: 'tick', dt });
      tickFx(dt);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
export async function bootCgApp(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = '';
  const uiRoot = document.createElement('div');
  uiRoot.className = 'ui-root cg-root';
  app.appendChild(uiRoot);
  mountFxCanvas(app);
  preloadItems();
  sfx.preloadAudio();
  const reload = (): CgState => initCgGame(loadCgSave(sdk.readData), utcDayKey());
  const rt: CgRt = {
    state: reload(),
    uiRoot,
    lastRender: '',
    lastBoardSig: '',
    shownScore: 0,
    glintTimer: 3.2,
    glintCursor: 0,
  };

  await sdk.initSdk(
    (m) => sfx.setPortalMuted(m),
    () => {
      rt.state = reload();
      rt.shownScore = rt.state.score;
      sfx.setUserMuted(rt.state.save.muted);
      dispatchCg(rt, { type: 'refreshDay', dayKey: utcDayKey() });
    },
  );
  rt.state = reload();
  sfx.setUserMuted(rt.state.save.muted);

  if (import.meta.env.MODE === 'qa') {
    window.__CG_QA__ = { state: () => rt.state, dispatch: (a) => dispatchCg(rt, a), sdkLog: sdk.sdkLog };
  }
  paintCg(rt);
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  sdk.loadingStop();
  bindCgEvents(rt);
  sdk.setLive(isCgActivePlay(rt.state) && !document.hidden);
  startCgLoop(rt);
}
