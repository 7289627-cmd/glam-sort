import { init, isLive, update } from './core/model';
import type { Action, AppState, Effect, Reward } from './core/types';
import * as A from './platform/audio';
import { loadSave, storeSave } from './platform/save';
import * as Sdk from './platform/sdk';
import { byId } from './view/fx';
import * as St from './view/stage';

let state: AppState = init(loadSave(Sdk.readData));
let [saveTimer, prefetched] = [0, false];

function moodOf(s: AppState): A.MusicMood {
  if (s.screen.kind !== 'run') return 'none';
  const k = s.screen.run.play.kind;
  return k === 'lab' || k === 'accuse' || k === 'examine' ? 'tense' : 'calm';
}
function flushSave(): void {
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  storeSave(Sdk.writeData, state.save);
}
function runAd(ad: Extract<Effect, { kind: 'ad' }>['ad'], onDone?: () => void): void {
  void Sdk.requestAd(ad, (playing) => {
    A.setMute('ad', playing);
    dispatch({ type: 'nav', a: { kind: 'ad', playing } });
  }).then((res) => (res === 'finished' && onDone ? onDone() : undefined));
}
function runFx(prev: AppState, e: Effect): void {
  if (e.kind === 'sfx') A.playSfx(e.sfx);
  else if (e.kind === 'happy') Sdk.happytime();
  else if (e.kind === 'found' && prev.screen.kind === 'run') St.onStageFound(prev.screen.run.caseId, e.zone);
  else if (e.kind === 'ad') runAd(e.ad);
}
function dispatch(a: Action): void {
  const [prev, step] = [state, update(state, a)];
  state = step.state;
  for (const e of step.fx) runFx(prev, e);
  const live = isLive(state);
  Sdk.setLive(live);
  if (live && !prefetched) {
    prefetched = true;
    window.setTimeout(St.prefetchCases, 1500);
  }
  A.setMusic(moodOf(state), state.screen.kind === 'run' ? state.screen.run.caseId : null);
  if (state.save !== prev.save) {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushSave, 500);
  }
}
const onRewardClick = (reward: Reward): void =>
  runAd({ type: 'rewarded', reward }, () => dispatch({ type: 'nav', a: { kind: 'reward', reward } }));

function wireLifecycle(): void {
  if (import.meta.env.VITE_QA === '1') {
    window.__QA__ = {
      state: () => state,
      dispatch,
      zoneAt: (id) => (state.screen.kind === 'run' ? St.zoneScreen(state.screen.run.caseId, id) : null),
      setTilt: St.setStageTilt,
      renderer: St.rendererKind,
      sdkLog: Sdk.sdkLog,
      audioMuted: A.isMuted,
    };
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    flushSave();
    if (state.screen.kind === 'run') dispatch({ type: 'nav', a: { kind: 'pause', on: true } });
  });
  window.addEventListener('pagehide', flushSave);
}
async function boot(): Promise<void> {
  await Sdk.initSdk(
    (m) => A.setMute('portal', m),
    () => {
      state = init(loadSave(Sdk.readData));
      dispatch({ type: 'nav', a: { kind: 'title' } });
    },
  );
  state = init(loadSave(Sdk.readData));
  A.setVolumes(state.save.settings.music, state.save.settings.sfx);
  St.initStage({
    root: byId('app', HTMLDivElement),
    day: new Date().toISOString().slice(0, 10),
    getState: () => state,
    dispatch,
    onUnlock: A.unlockAudio,
    onMuteToggle: () => A.setMute('user', !A.isMuted()),
    onRewardClick,
    isMuted: A.isMuted,
    canRewarded: Sdk.canRewarded,
  });
  Sdk.loadingStop();
  wireLifecycle();
  let last = performance.now();
  const loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    dispatch({ type: 'tick', dt });
    St.tickStage(dt, state);
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
}
void boot();
