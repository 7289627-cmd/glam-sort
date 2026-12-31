import { askReward } from './ad-reward';
import { initGame, isActivePlay, step } from './core/engine';
import { isTilePlayable } from './core/layouts';
import type { Action, BoosterId, FxEvent, GameState, ThemeId } from './core/types';
import { loadSave, storeSave } from './platform/save';
import * as sdk from './platform/sdk';
import { pressBooster } from './press-booster';
import { emitFx, emitTileSparkle, mountFxCanvas, preloadItems, tickFx } from './view/fx';
import * as sfx from './view/sound';
import { patchLiveHud, syncApp } from './view/ui';

const INSTANT_PLAY = import.meta.env.VITE_PORTAL === 'crazygames';
const KEY_BOOSTER: Readonly<Record<string, BoosterId>> = { z: 'undo', m: 'magnet', s: 'shuffle' };

let state: GameState = initGame(loadSave(sdk.readLocal), 104729, INSTANT_PLAY);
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

// An ad that loads after the first tile waits for the next restart instead of cutting into play.
const isFreshBoard = (): boolean => state.cleared + state.tray.length === 0;
function dispatch(a: Action): void {
  const prevSave = state.save;
  const res = step(state, a);
  state = res.state;
  if (state.score < shownScore) shownScore = state.score;
  if (state.save !== prevSave) {
    sfx.setUserMuted(state.save.muted);
    storeSave(sdk.writeLocal, state.save);
  }
  const active = isActivePlay(state);
  sfx.setAdMuted(state.adPlaying);
  sdk.setLive(active);
  sfx.setMusic(active && !document.hidden ? 'full' : 'off');
  if (res.fx.length > 0) handleFx(res.fx);
  if (res.ad === 'midgame') {
    void sdk.requestAd('midgame', (playing) => dispatch({ type: 'ad', playing }), { stillGood: isFreshBoard });
  }
  paint();
}

function askRevive(): void {
  const still = (): boolean => state.modal.kind === 'revive';
  void askReward({ send: dispatch, prize: { type: 'revive' }, still, freeIfNone: true });
}
const asBooster = (v: string): BoosterId | null => (v === 'undo' || v === 'magnet' || v === 'shuffle' ? v : null);
const themes: readonly ThemeId[] = ['velvet', 'rose', 'sapphire', 'emerald', 'champagne', 'berry'];

function triggerBooster(arg: string, byKey = false): void {
  const id = asBooster(arg);
  if (id === null || !isActivePlay(state)) return;
  const works = (): boolean => step(state, { type: 'booster', id, free: true }).fx.length > 0;
  const ad = { board: () => `${state.spec.wave}:${state.save.runs}`, spend: () => dispatch({ type: 'booster', id }) };
  pressBooster({ id, left: state.charges[id], works, byKey, ...ad, send: dispatch, freeIfNone: true });
}

const UI_ACT: Readonly<Record<string, (el: HTMLElement) => void>> = {
  privacyOptions: () => void sdk.showPrivacyOptions().then(paint),
  play: () => dispatch({ type: 'play' }),
  booster: (el) => triggerBooster(el.dataset['arg'] ?? ''),
  reviveAd: () => askRevive(),
  reviveFree: () => dispatch({ type: 'revive' }),
  giveUp: () => dispatch({ type: 'giveUp' }),
  restart: () => dispatch({ type: 'restart' }),
  pause: () => dispatch({ type: 'openModal', kind: 'pause' }),
  resume: () => dispatch({ type: 'openModal', kind: 'none' }),
  selectTheme: (el) => {
    const id = themes.find((theme) => theme === el.dataset['arg']);
    if (id !== undefined) dispatch({ type: 'selectTheme', id });
  },
  mute: () => dispatch({ type: 'mute' }),
};

function onPointerDown(e: PointerEvent): void {
  sfx.unlockAudio();
  sdk.tapDuringAd();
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
  if (b !== undefined && !e.repeat) triggerBooster(b, true);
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
  void preloadItems();
  sfx.preloadAudio();
  uiRoot.addEventListener('pointerdown', onPointerDown);
  uiRoot.addEventListener('click', onUiClick);
  document.addEventListener('visibilitychange', () =>
    sfx.setMusic(isActivePlay(state) && !document.hidden ? 'full' : 'off'),
  );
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
  import.meta.env.MODE !== 'qa' || new URLSearchParams(window.location.search).get('cg') === '1';

async function startApp(): Promise<void> {
  sfx.keepAudioAwake();
  if (isCgEdition()) {
    const [mod] = await Promise.all([import('./cg-app'), import('./styles-cg.css')]);
    if (import.meta.env.VITE_PORTAL === 'mobile') await import('./phone.css');
    if (import.meta.env.VITE_PORTAL === 'standalone') await import('./standalone');
    await mod.bootCgApp();
    return;
  }
  await boot();
}

void startApp();
