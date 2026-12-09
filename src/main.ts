import { initGame, isActivePlay, step } from './core/engine';
import type { Action, BoosterId, FxEvent, GameState, ThemeId } from './core/types';
import { loadSave, storeSave } from './platform/save';
import {
  canRewarded,
  happytime,
  initSdk,
  loadingStop,
  readData,
  requestAd,
  sdkLog,
  setLive,
  writeData,
} from './platform/sdk';
import { emitFx, mountFxCanvas, preloadItems, tickFx } from './view/fx';
import {
  playFxSound,
  playUiClick,
  preloadAudio,
  setAdMuted,
  setBgmActive,
  setPortalMuted,
  setUserMuted,
  unlockAudio,
} from './view/sound';
import { patchLiveHud, renderApp } from './view/ui';

const todayKey = (): string => new Date().toISOString().slice(0, 10);

let state: GameState = initGame(loadSave(readData), todayKey());
let uiRoot: HTMLDivElement | null = null;
let lastRender = '';
let lastModal = '';
let shownScore = 0;

function renderKey(s: GameState): string {
  return JSON.stringify([
    s.spec.level,
    s.wave,
    s.dailyMode,
    s.cells,
    s.tray,
    s.combo,
    s.charge,
    s.idleSec >= 4,
    s.cleared,
    s.modal,
    s.save,
    canRewarded(),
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

function centerSagaPin(): void {
  const box = uiRoot?.querySelector('[data-saga-scroll]');
  const cur = uiRoot?.querySelector('.m-node.current');
  if (!(box instanceof HTMLElement) || !(cur instanceof HTMLElement)) return;
  box.scrollTop = Math.max(0, cur.offsetTop - box.clientHeight * 0.56);
}

function paint(): void {
  if (!uiRoot) return;
  const k = renderKey(state);
  if (k !== lastRender) {
    lastRender = k;
    uiRoot.innerHTML = renderApp(state, canRewarded(), shownScore);
    if (state.modal.kind === 'map' && lastModal !== 'map') centerSagaPin();
    lastModal = state.modal.kind;
  } else {
    patchLiveHud(uiRoot, state, shownScore);
  }
}

function handleFx(fx: readonly FxEvent[]): void {
  emitFx(fx);
  for (const ev of fx) {
    playFxSound(ev);
    if (ev.kind === 'pop') {
      pulseClass('.cabinet', ev.combo >= 3 ? 'shake-big' : 'shake', 260);
      pulseClass('.score-hero', 'bump', 240);
    } else if (ev.kind === 'win') happytime();
  }
}

function dispatch(a: Action): void {
  const prevSave = state.save;
  const res = step(state, a);
  state = res.state;
  if (state.score < shownScore) shownScore = state.score;
  if (state.save !== prevSave) {
    setUserMuted(state.save.muted);
    storeSave(writeData, state.save);
  }
  const active = isActivePlay(state);
  setAdMuted(state.adPlaying);
  setLive(active);
  setBgmActive(active && !document.hidden);
  if (res.fx.length > 0) handleFx(res.fx);
  if (res.ad === 'midgame') {
    void requestAd('midgame', (playing) => dispatch({ type: 'ad', playing }));
  }
  paint();
}

async function runRewarded(onDone: () => void): Promise<void> {
  const out = await requestAd('rewarded', (playing) => dispatch({ type: 'ad', playing }));
  if (out === 'finished') onDone();
}

const asBooster = (v: string): BoosterId | null => (v === 'undo' || v === 'magnet' || v === 'shuffle' ? v : null);
const asTheme = (v: string): ThemeId | null =>
  v === 'velvet' || v === 'rose' || v === 'sapphire' || v === 'emerald' || v === 'champagne' ? v : null;

function triggerBooster(arg: string): void {
  const id = asBooster(arg);
  if (id === null) return;
  if (state.save.charges[id] > 0) dispatch({ type: 'booster', id });
  else if (canRewarded()) void runRewarded(() => dispatch({ type: 'booster', id, free: true }));
}

const UI_ACT: Readonly<Record<string, (el: HTMLElement) => void>> = {
  start: () => dispatch({ type: 'start' }),
  playStage: (el) => dispatch({ type: 'start', level: Number(el.dataset['level'] ?? 1) }),
  playDaily: () => dispatch({ type: 'start', daily: true }),
  openMap: () => dispatch({ type: 'openModal', kind: 'map' }),
  openShop: () => dispatch({ type: 'openModal', kind: 'shop' }),
  openDaily: () => dispatch({ type: 'openModal', kind: 'daily' }),
  openStarChest: () => dispatch({ type: 'openStarChest' }),
  doubleChestAd: () => void runRewarded(() => dispatch({ type: 'doubleChest' })),
  claimDaily: () => dispatch({ type: 'claimDaily' }),
  claimDailyAd: () => void runRewarded(() => dispatch({ type: 'claimDaily', doubled: true })),
  selectTheme: (el) => {
    const id = asTheme(el.dataset['arg'] ?? '');
    if (id !== null) dispatch({ type: 'selectTheme', id });
  },
  buyBooster: (el) => {
    const id = asBooster(el.dataset['arg'] ?? '');
    if (id !== null) dispatch({ type: 'buyBooster', id });
  },
  pick: (el) => dispatch({ type: 'pick', cellId: Number(el.dataset['cell'] ?? 0) }),
  booster: (el) => triggerBooster(el.dataset['arg'] ?? ''),
  reviveAd: () => void runRewarded(() => dispatch({ type: 'revive' })),
  reviveFree: () => dispatch({ type: 'revive' }),
  doubleAd: () => void runRewarded(() => dispatch({ type: 'doubleCoins' })),
  nextLevel: () => dispatch({ type: 'nextLevel' }),
  restart: () => dispatch({ type: 'restart' }),
  pause: () => dispatch({ type: 'pause', on: true }),
  resume: () => dispatch({ type: 'pause', on: false }),
  mute: () => dispatch({ type: 'mute' }),
};

function onUiClick(e: Event): void {
  const el = e.target instanceof Element ? e.target.closest('[data-act]') : null;
  if (!(el instanceof HTMLElement)) return;
  unlockAudio();
  const act = el.dataset['act'] ?? '';
  if (act !== 'pick' && act !== 'booster') playUiClick();
  UI_ACT[act]?.(el);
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
  preloadAudio();
  uiRoot.addEventListener('pointerdown', () => unlockAudio(), { passive: true });
  uiRoot.addEventListener('click', onUiClick);
  document.addEventListener('visibilitychange', () => setBgmActive(isActivePlay(state) && !document.hidden));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.modal.kind === 'none') dispatch({ type: 'pause', on: true });
  });
  await initSdk(
    (m) => setPortalMuted(m),
    () => {
      state = initGame(loadSave(readData), todayKey());
      shownScore = state.score;
      paint();
    },
  );
  state = initGame(loadSave(readData), todayKey());
  shownScore = state.score;
  setUserMuted(state.save.muted);
  if (import.meta.env.MODE === 'qa') window.__QA__ = { state: () => state, dispatch, sdkLog };
  loadingStop();
  paint();
  startLoop();
}

void boot();
