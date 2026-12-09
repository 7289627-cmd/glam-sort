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
import { emitCellSparkle, emitFx, mountFxCanvas, preloadItems, tickFx } from './view/fx';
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
import { patchLiveHud, syncApp } from './view/ui';

let state: GameState = initGame(loadSave(readData));
let uiRoot: HTMLDivElement | null = null;
let lastRender = '';
let lastWaveSig = '';
let shownScore = 0;
let spinTimer = 2.8;
let spinCursor = 0;

function renderKey(s: GameState): string {
  return JSON.stringify([
    s.spec.wave,
    s.cells,
    s.tray,
    s.charges,
    s.combo,
    s.tierIndex,
    s.beatBestThisRun,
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

function nextGlintCellId(): number | null {
  if (!uiRoot || !isActivePlay(state)) return null;
  const active = state.cells.filter((c) => c.stack.length > 0);
  if (active.length === 0) return null;
  spinCursor = (spinCursor + 5) % active.length;
  return active[spinCursor]?.id ?? null;
}

function triggerPassiveGlint(): void {
  const id = nextGlintCellId();
  if (id === null || !uiRoot) return;
  const box = uiRoot.querySelector(`[data-cell-box="${id}"]`);
  const btn = uiRoot.querySelector(`[data-cell="${id}"]`);
  if (!(box instanceof HTMLElement) || !(btn instanceof HTMLElement)) return;
  if (btn.classList.contains('guide') || btn.classList.contains('pair-glow')) return;
  box.classList.remove('glint-on');
  btn.classList.remove('ambient-hop');
  box.getBoundingClientRect();
  box.classList.add('glint-on');
  btn.classList.add('ambient-hop');
  emitCellSparkle(id);
  window.setTimeout(() => {
    box.classList.remove('glint-on');
    btn.classList.remove('ambient-hop');
  }, 950);
}

function paint(): void {
  if (!uiRoot) return;
  const k = renderKey(state);
  if (k !== lastRender) {
    lastRender = k;
    const waveSig = state.modal.kind === 'title' ? 'title' : `${state.spec.wave}:${state.save.runs}`;
    const deal = state.modal.kind === 'none' && waveSig !== lastWaveSig;
    if (state.modal.kind !== 'title') lastWaveSig = waveSig;
    syncApp(uiRoot, state, { canAd: canRewarded(), shownScore, deal });
  } else {
    patchLiveHud(uiRoot, state, shownScore);
  }
}

function handleFx(fx: readonly FxEvent[]): void {
  emitFx(fx);
  for (const ev of fx) {
    playFxSound(ev);
    if (ev.kind === 'pop') {
      pulseClass('.cabinet', ev.combo >= 3 ? 'shake-big' : 'shake', 240);
      pulseClass('.score-hero', 'bump', 220);
    } else if (ev.kind === 'waveClear' || ev.kind === 'newBest') {
      happytime();
    }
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
  v === 'velvet' || v === 'rose' || v === 'sapphire' || v === 'emerald' || v === 'champagne' || v === 'berry'
    ? v
    : null;

function triggerBooster(arg: string): void {
  const id = asBooster(arg);
  if (id === null) return;
  if (state.charges[id] > 0) dispatch({ type: 'booster', id });
  else if (canRewarded()) void runRewarded(() => dispatch({ type: 'booster', id, free: true }));
}

const UI_ACT: Readonly<Record<string, (el: HTMLElement) => void>> = {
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
  unlockAudio();
  if (!e.isPrimary || e.button !== 0) return;
  const el = e.target instanceof Element ? e.target.closest('[data-act="pick"]') : null;
  if (!(el instanceof HTMLElement)) return;
  e.preventDefault();
  dispatch({ type: 'pick', cellId: Number(el.dataset['cell'] ?? 0) });
}

function onUiClick(e: Event): void {
  const el = e.target instanceof Element ? e.target.closest('[data-act]') : null;
  if (!(el instanceof HTMLElement)) return;
  const act = el.dataset['act'] ?? '';
  if (act === 'pick') return;
  unlockAudio();
  if (act !== 'booster') playUiClick();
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
      if (isActivePlay(state)) {
        spinTimer -= dt;
        if (spinTimer <= 0) {
          spinTimer = 3.6;
          triggerPassiveGlint();
        }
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
  uiRoot.addEventListener('pointerdown', onPointerDown);
  uiRoot.addEventListener('click', onUiClick);
  document.addEventListener('visibilitychange', () => setBgmActive(isActivePlay(state) && !document.hidden));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.modal.kind === 'none') dispatch({ type: 'openModal', kind: 'pause' });
  });
  await initSdk(
    (m) => setPortalMuted(m),
    () => {
      state = initGame(loadSave(readData));
      shownScore = state.score;
      paint();
    },
  );
  state = initGame(loadSave(readData));
  shownScore = state.score;
  setUserMuted(state.save.muted);
  if (import.meta.env.MODE === 'qa') window.__QA__ = { state: () => state, dispatch, sdkLog };
  loadingStop();
  paint();
  startLoop();
}

void boot();
