import { initGame, isActivePlay, step } from './core/engine';
import { isTilePlayable } from './core/layouts';
import type { Action, BoosterId, FxEvent, GameState, ThemeId } from './core/types';
import { loadSave, storeSave } from './platform/save';
import * as sdk from './platform/sdk';
import { emitFx, emitTileSparkle, mountFxCanvas, preloadItems, tickFx } from './view/fx';
import * as sfx from './view/sound';
import { patchLiveHud, syncApp } from './view/ui';

const INSTANT_PLAY = import.meta.env.VITE_PORTAL === 'crazygames';
const KEY_BOOSTER: Readonly<Record<string, BoosterId>> = { z: 'undo', m: 'magnet', s: 'shuffle' };

let state: GameState = initGame(loadSave(sdk.readData), 104729, INSTANT_PLAY);
let uiRoot: HTMLDivElement | null = null;
let lastRender = '';
let lastWaveSig = '';
let shownScore = 0;
let spinTimer = 2.8;
let spinCursor = 0;

function renderKey(s: GameState): string {
  return JSON.stringify([
    s.spec.wave,
    s.tiles,
    s.tray,
    s.charges,
    s.combo,
    s.tierIndex,
    s.beatBestThisRun,
    s.idleSec >= 4,
    s.cleared,
    s.modal,
    s.save,
    sdk.canRewarded(),
    sdk.hasPrivacyOptions(),
  ]);
}

function pulseClass(sel: string, cls: string, ms: number): void {
  const el = uiRoot?.querySelector(sel);
  if (!(el instanceof HTMLElement)) return;
  el.classList.remove(cls);
  el.getBoundingClientRect();
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), ms);
}

function nextGlintTileUid(): number | null {
  if (!uiRoot || !isActivePlay(state)) return null;
  const open = state.tiles.filter((t) => !t.mystery && isTilePlayable(t, state.tiles));
  if (open.length === 0) return null;
  spinCursor = (spinCursor + 5) % open.length;
  return open[spinCursor]?.uid ?? null;
}

function triggerPassiveGlint(): void {
  const uid = nextGlintTileUid();
  if (uid === null || !uiRoot) return;
  const tile = uiRoot.querySelector(`[data-tile="${uid}"]`);
  if (!(tile instanceof HTMLElement)) return;
  if (tile.classList.contains('guide') || tile.classList.contains('pair-glow')) return;
  tile.classList.remove('glint-on');
  tile.getBoundingClientRect();
  tile.classList.add('glint-on');
  emitTileSparkle(uid);
  window.setTimeout(() => tile.classList.remove('glint-on'), 920);
}

function paint(): void {
  if (!uiRoot) return;
  const k = renderKey(state);
  if (k !== lastRender) {
    lastRender = k;
    const waveSig = state.modal.kind === 'title' ? 'title' : `${state.spec.wave}:${state.save.runs}`;
    const deal = state.modal.kind === 'none' && waveSig !== lastWaveSig;
    if (state.modal.kind !== 'title') lastWaveSig = waveSig;
    syncApp(uiRoot, state, { privacyOptions: sdk.hasPrivacyOptions(), canAd: sdk.canRewarded(), shownScore, deal });
  } else {
    patchLiveHud(uiRoot, state, shownScore);
  }
}

function handleFx(fx: readonly FxEvent[]): void {
  emitFx(fx);
  for (const ev of fx) {
    sfx.playFxSound(ev);
    if (ev.kind === 'pop') {
      pulseClass('.cabinet', ev.combo >= 3 ? 'shake-big' : 'shake', 240);
      pulseClass('.score-hero', 'bump', 220);
    } else if (ev.kind === 'waveClear' || ev.kind === 'newBest') {
      sdk.happytime();
    }
  }
}

function dispatch(a: Action): void {
  const prevSave = state.save;
  const res = step(state, a);
  state = res.state;
  if (state.score < shownScore) shownScore = state.score;
  if (state.save !== prevSave) {
    sfx.setUserMuted(state.save.muted);
    storeSave(sdk.writeData, state.save);
  }
  const active = isActivePlay(state);
  sfx.setAdMuted(state.adPlaying);
  sdk.setLive(active);
  sfx.setBgmActive(active && !document.hidden);
  if (res.fx.length > 0) handleFx(res.fx);
  if (res.ad === 'midgame') {
    void sdk.requestAd('midgame', (playing) => dispatch({ type: 'ad', playing }));
  }
  paint();
}

async function runRewarded(onDone: () => void): Promise<void> {
  const out = await sdk.requestAd('rewarded', (playing) => dispatch({ type: 'ad', playing }));
  if (out === 'finished' || out === 'unavailable') onDone();
}

const asBooster = (v: string): BoosterId | null => (v === 'undo' || v === 'magnet' || v === 'shuffle' ? v : null);
const asTheme = (v: string): ThemeId | null =>
  v === 'velvet' || v === 'rose' || v === 'sapphire' || v === 'emerald' || v === 'champagne' || v === 'berry'
    ? v
    : null;

function triggerBooster(arg: string): void {
  const id = asBooster(arg);
  if (id === null) return;
  if (state.charges[id] > 0) dispatch({ type: 'booster', id });
  else if (sdk.canRewarded()) void runRewarded(() => dispatch({ type: 'booster', id, free: true }));
}

const UI_ACT: Readonly<Record<string, (el: HTMLElement) => void>> = {
  privacyOptions: () => void sdk.showPrivacyOptions().then(paint),
  play: () => dispatch({ type: 'play' }),
  booster: (el) => triggerBooster(el.dataset['arg'] ?? ''),
  reviveAd: () => void runRewarded(() => dispatch({ type: 'revive' })),
  reviveFree: () => dispatch({ type: 'revive' }),
  giveUp: () => dispatch({ type: 'giveUp' }),
  restart: () => dispatch({ type: 'restart' }),
  pause: () => dispatch({ type: 'openModal', kind: 'pause' }),
  resume: () => dispatch({ type: 'openModal', kind: 'none' }),
  selectTheme: (el) => {
    const id = asTheme(el.dataset['arg'] ?? '');
    if (id !== null) dispatch({ type: 'selectTheme', id });
  },
  mute: () => dispatch({ type: 'mute' }),
};

function onPointerDown(e: PointerEvent): void {
  sfx.unlockAudio();
  if (!e.isPrimary || e.button !== 0) return;
  const el = e.target instanceof Element ? e.target.closest('[data-act="pick"]') : null;
  if (!(el instanceof HTMLElement)) return;
  e.preventDefault();
  dispatch({ type: 'pick', tileUid: Number(el.dataset['tile'] ?? 0) });
}

function onUiClick(e: Event): void {
  const el = e.target instanceof Element ? e.target.closest('[data-act]') : null;
  if (!(el instanceof HTMLElement)) return;
  const act = el.dataset['act'] ?? '';
  if (act === 'pick') return;
  sfx.unlockAudio();
  if (act !== 'booster') sfx.playUiClick();
  UI_ACT[act]?.(el);
}

function togglePauseKey(): void {
  if (state.modal.kind === 'none') dispatch({ type: 'openModal', kind: 'pause' });
  else if (state.modal.kind === 'pause') dispatch({ type: 'openModal', kind: 'none' });
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') {
    togglePauseKey();
    return;
  }
  const b = KEY_BOOSTER[e.key.toLowerCase()];
  if (b !== undefined && isActivePlay(state)) triggerBooster(b);
}

function startLoop(): void {
  let last = performance.now();
  const loop = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (dt > 0) {
      if (shownScore < state.score) {
        shownScore = Math.min(state.score, shownScore + Math.max(120, (state.score - shownScore) * 8) * dt);
      }
      if (isActivePlay(state) && (spinTimer -= dt) <= 0) {
        spinTimer = 3.6;
        triggerPassiveGlint();
      }
      dispatch({ type: 'tick', dt });
      tickFx(dt);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

async function boot(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = '';
  uiRoot = document.createElement('div');
  uiRoot.className = 'ui-root';
  app.appendChild(uiRoot);
  mountFxCanvas(app);
  preloadItems();
  sfx.preloadAudio();
  uiRoot.addEventListener('pointerdown', onPointerDown);
  uiRoot.addEventListener('click', onUiClick);
  document.addEventListener('visibilitychange', () => sfx.setBgmActive(isActivePlay(state) && !document.hidden));
  window.addEventListener('keydown', onKeyDown);
  sfx.setUserMuted(state.save.muted);
  sdk.setLive(isActivePlay(state));
  if (import.meta.env.MODE === 'qa') window.__QA__ = { state: () => state, dispatch, sdkLog: sdk.sdkLog };
  paint();
  startLoop();
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  await sdk.initSdk(sfx.setPortalMuted, paint);
  sdk.loadingStop();
  paint();
}

const isCgEdition = (): boolean =>
  import.meta.env.VITE_PORTAL === 'crazygames' ||
  (import.meta.env.MODE === 'qa' && new URLSearchParams(window.location.search).get('cg') === '1');

async function startApp(): Promise<void> {
  if (isCgEdition()) {
    await import('./styles-cg.css');
    const mod = await import('./cg-app');
    await mod.bootCgApp();
    return;
  }
  await boot();
}

void startApp();
