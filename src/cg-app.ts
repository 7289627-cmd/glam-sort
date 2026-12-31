import { askReward } from './ad-reward';
import { asBooster, asTab, asTheme } from './cg-args';
import { bindCgInput } from './cg-input';
import { boardGone, boardSig, joinStores, lookForNewer, openGame, playOn, utcDayKey } from './cg-stores';
import { isStationId } from './core/cg-boutique';
import { isCgActivePlay, stepCg } from './core/cg-engine';
import type { CgAction, CgFxEvent, CgState, CgStepResult } from './core/cg-types';
import { isTilePlayable } from './core/layouts';
import { pressedTwice } from './double-tap';
import { feelFx, isFreshBoard, openPhone, startPhone } from './phone';
import { keepCgBoards, keepCgSave } from './platform/cg-sync';
import * as sdk from './platform/sdk';
import { pressBooster } from './press-booster';
import { wakeEngine } from './view/awake';
import { patchCgHudLive, syncCgApp } from './view/cg-ui';
import { emitFx, emitTileSparkle, emitUpgradeFx, mountFxCanvas, resetFx, tickFx } from './view/fx';
import { advanceCollector, pulseEl, displayedState, prepareCollector, resetCollector } from './view/collector';
import { loadBoard, loadRest } from './view/opening';
import * as sfx from './view/sound';

const PHONE = import.meta.env.VITE_PORTAL === 'mobile';
const feel = PHONE ? feelFx : (): void => undefined;

type CgRt = {
  state: CgState;
  uiRoot: HTMLDivElement;
  dirty: boolean;
  lastBoardSig: string;
  shownScore: number;
  glintTimer: number;
  glintCursor: number;
};
function paintCg(rt: CgRt): void {
  const view = displayedState(rt.state);
  if (!rt.dirty) {
    patchCgHudLive(rt.uiRoot, view, rt.shownScore);
    return;
  }
  rt.dirty = false;
  const bSig = boardSig(rt.state);
  const deal = rt.state.tab === 'play' && rt.state.modal.kind === 'none' && bSig !== rt.lastBoardSig;
  if (rt.state.tab === 'play') rt.lastBoardSig = bSig;
  syncCgApp(rt.uiRoot, view, { canAd: sdk.canRewarded(), shownScore: rt.shownScore, deal });
}
// Some things are heard inside another sound: a new best inside a clear, and tiles inside the pull of the Magnet.
const HEARD_IN: Readonly<Partial<Record<string, string>>> = { newBest: 'waveClear', fly: 'magnet' };
const shouldPlay = (ev: CgFxEvent, fx: readonly CgFxEvent[]): boolean => !fx.some((e) => e.kind === HEARD_IN[ev.kind]);
function handleCgFx(rt: CgRt, fx: readonly CgFxEvent[]): void {
  feel(fx, rt.state);
  sfx.setScene(rt.state);
  for (const ev of fx) {
    if (ev.kind === 'upgrade') {
      emitUpgradeFx(ev);
      sfx.playBought(ev);
      sdk.happytime();
      continue;
    }
    if (ev.kind !== 'fly') emitFx([ev]);
    if (shouldPlay(ev, fx)) sfx.playFxSound(ev);
    if (ev.kind === 'pop') {
      pulseEl(rt.uiRoot, '.cg-tabletop', ev.combo >= 3 ? 'shake-big' : 'shake', 220);
      pulseEl(rt.uiRoot, '[data-cg-fever]', 'surge', 240);
      pulseEl(rt.uiRoot, '.cg-score-num', 'bump', 200);
    } else if (['waveClear', 'newBest'].includes(ev.kind)) sdk.happytime();
  }
}
const hint = (s: CgState): number => Number(s.idleSec >= 4) + Number(s.idleSec >= 1.2) + s.combo * 3;
// Between stages the music plays on, softly. An ad or another browser tab stops it.
function syncPlayback(state: CgState): void {
  const away = document.hidden || state.adPlaying;
  const live = isCgActivePlay(state) && !away;
  sfx.setAdMuted(state.adPlaying);
  sdk.setLive(live);
  const between = away ? 'off' : 'soft';
  sfx.setMusic(live ? 'full' : between);
  // iOS stops the sound for a call or an ad and does not start it again by itself.
  if (PHONE && !away) wakeEngine();
}
function showResult(rt: CgRt, before: CgState, res: CgStepResult): void {
  if (res.fx.length > 0) handleCgFx(rt, prepareCollector(before, rt.state, res.fx));
  const more = PHONE ? { stillGood: () => isFreshBoard(rt.state) } : {};
  if (res.ad === 'midgame') void sdk.requestAd('midgame', (playing) => dispatchCg(rt, { type: 'ad', playing }), more);
  paintCg(rt);
}
function dispatchCg(rt: CgRt, a: CgAction): void {
  if (boardGone(rt, a)) return;
  // The game may have been open since yesterday.
  if (a.type !== 'tick') rt.state = { ...rt.state, today: utcDayKey() };
  const before = rt.state;
  const res = stepCg(before, a);
  if (a.type !== 'tick' || hint(before) !== hint(res.state)) rt.dirty = true;
  if (['nextStage', 'restart', 'switchTab', 'startStage', 'startDaily', 'refreshDay', 'revive'].includes(a.type)) {
    resetCollector(rt.uiRoot);
    resetFx();
  }
  rt.state = res.state;
  rt.shownScore = Math.min(rt.state.score, rt.shownScore);
  if (rt.state.save !== before.save) {
    playOn(rt, keepCgSave(rt.state.save));
    sfx.setMix(rt.state.save);
  }
  if (a.type !== 'tick') {
    keepCgBoards(rt.state);
    syncPlayback(rt.state);
  }
  showResult(rt, before, res);
}

function askRevive(rt: CgRt): void {
  const still = (): boolean => rt.state.modal.kind === 'revive';
  void askReward({ send: (a) => dispatchCg(rt, a), prize: { type: 'revive' }, still, freeIfNone: PHONE });
}

function triggerBooster(rt: CgRt, arg: string, byKey = false): void {
  if (!isCgActivePlay(rt.state)) return;
  const id = asBooster(arg);
  if (id === null) return;
  const works = (): boolean => stepCg(rt.state, { type: 'booster', id, free: true }).fx.length > 0;
  if (!byKey && works() && pressedTwice(id, performance.now())) return;
  const spend = (): void => dispatchCg(rt, { type: 'booster', id });
  const ad = { freeIfNone: PHONE, board: () => boardSig(rt.state), send: (a: CgAction): void => dispatchCg(rt, a) };
  pressBooster({ id, left: rt.state.charges[id], works, byKey, spend, ...ad });
}

function buildActionMap(rt: CgRt): Readonly<Record<string, (el: HTMLElement) => void>> {
  return {
    booster: (el) => triggerBooster(rt, el.dataset['arg'] ?? ''),
    nextStage: () => dispatchCg(rt, { type: 'nextStage' }),
    startStage: (el) => dispatchCg(rt, { type: 'startStage', stage: Number(el.dataset['arg'] ?? 1) }),
    startDaily: () => dispatchCg(rt, { type: 'startDaily', dayKey: utcDayKey() }),
    switchTab: (el) => {
      const tab = asTab(el.dataset['arg'] ?? '');
      // PLAY can take the place of the price: the second half of a double tap must not press it.
      const again = el.classList.contains('cg-room-play') && pressedTwice('shop', performance.now());
      if (tab !== null && !again) dispatchCg(rt, { type: 'switchTab', tab });
    },
    upgradeStation: ({ dataset: { arg: id = '', price } }) => {
      if (!isStationId(id) || pressedTwice('shop', performance.now())) return;
      dispatchCg(rt, { type: 'upgradeStation', id, price: Number(price) });
    },
    reviveAd: () => askRevive(rt),
    reviveFree: () => dispatchCg(rt, { type: 'revive' }),
    restart: () => dispatchCg(rt, { type: 'restart' }),
    pause: () => dispatchCg(rt, { type: 'openModal', kind: 'pause' }),
    resume: () => dispatchCg(rt, { type: 'openModal', kind: 'none' }),
    selectTheme: (el) => {
      const id = asTheme(el.dataset['arg'] ?? '');
      if (id !== null) dispatchCg(rt, { type: 'selectTheme', id });
    },
    music: () => dispatchCg(rt, { type: 'audio', channel: 'musicOff' }),
    effects: () => dispatchCg(rt, { type: 'audio', channel: 'effectsOff' }),
    mute: () => dispatchCg(rt, { type: 'mute' }),
  };
}
function bindCgEvents(rt: CgRt): void {
  bindCgInput({
    root: rt.uiRoot,
    state: () => rt.state,
    dispatch: (a) => dispatchCg(rt, a),
    acts: buildActionMap(rt),
    boosterKey: (id) => triggerBooster(rt, id, true),
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) joinStores(rt);
    dispatchCg(rt, { type: 'refreshDay', dayKey: utcDayKey() });
  });
  window.addEventListener('storage', () => lookForNewer(rt));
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
  syncPlayback(rt.state);
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (dt > 0) {
      if (advanceCollector(now, (fx) => handleCgFx(rt, fx))) rt.dirty = true;
      const goal = displayedState(rt.state).score;
      if (rt.shownScore < goal) {
        const diff = goal - rt.shownScore;
        rt.shownScore = Math.min(goal, rt.shownScore + Math.max(120, diff * 8) * dt);
      }
      tickGlint(rt, dt);
      dispatchCg(rt, { type: 'tick', dt });
      tickFx(dt);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function joinAndPlay(rt: CgRt): void {
  joinStores(rt);
  syncPlayback(rt.state);
}
export async function bootCgApp(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;
  if (PHONE) openPhone();
  const uiRoot = document.createElement('div');
  uiRoot.className = 'ui-root cg-root';
  app.replaceChildren(uiRoot);
  mountFxCanvas(app);
  const joinPortal = (): void => joinAndPlay(rt);
  const rt: CgRt = {
    state: openGame(joinPortal),
    uiRoot,
    dirty: true,
    lastBoardSig: '',
    shownScore: 0,
    glintTimer: 3.2,
    glintCursor: 0,
  };

  void loadBoard(rt.state);
  if (!PHONE)
    await sdk.initSdk(
      (m) => sfx.setPortalMuted(m),
      () => {
        rt.state = openGame(joinPortal);
        rt.shownScore = rt.state.score;
        sfx.setMix(rt.state.save);
        dispatchCg(rt, { type: 'refreshDay', dayKey: utcDayKey() });
      },
      joinPortal,
    );
  rt.state = openGame(joinPortal);
  rt.shownScore = rt.state.score;
  sfx.setMix(rt.state.save);
  await loadBoard(rt.state);

  if (import.meta.env.VITE_QA === '1') {
    window.__CG_QA__ = { state: () => rt.state, dispatch: (a) => dispatchCg(rt, a), sdkLog: sdk.sdkLog };
  }
  paintCg(rt);
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  if (PHONE) startPhone(rt, (a) => dispatchCg(rt, a));
  sdk.loadingStop();
  bindCgEvents(rt);
  startCgLoop(rt);
  void loadRest();
}
