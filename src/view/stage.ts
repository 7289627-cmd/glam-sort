import { caseById, zonesFor } from '../content/cases';
import type { Action, AppState, CaseId, HuntState, Run, Vec2 } from '../core/types';
import { drawBoard, mountBoard, syncBoard } from './board';
import { type Camera, createCamera, parallaxShift, viewRect, wireInput } from './camera';
import { spawnPolaroid, spawnRing, syncBezel, syncPins, wireUi, zoneScreenPos } from './fx';
import { hideMini, mountMini, syncMini } from './miniView';
import { createPlate2d } from './plate2d';
import { createPlateGl, type PlateImgs, type PlateRenderer } from './plateGl';
import * as S from './screens';

export type StageOpts = Readonly<{
  root: HTMLElement;
  day: string;
  getState: () => AppState;
  dispatch: (a: Action) => void;
  onUnlock: () => void;
  onMuteToggle: () => void;
  onRewardClick: (r: 'charges' | 'moves') => void;
  isMuted: () => boolean;
  canRewarded: () => boolean;
}>;
type Els = Readonly<{
  c: HTMLCanvasElement;
  pins: HTMLDivElement;
  fx: HTMLDivElement;
  bezel: HTMLDivElement;
  hud: HTMLDivElement;
  ui: HTMLDivElement;
}>;
let [cfg, els, renderer]: [StageOpts | null, Els | null, PlateRenderer | null] = [null, null, null];
let cam: Camera = createCamera(1280, 720);
let loaded: Readonly<{ id: CaseId; imgs: PlateImgs | null }> = { id: 'manor', imgs: null };
let [elapsed, lastKey] = [0, ''];
let flags = { lock: false, freeze: false, qa: false };

const loadImg = (url: string): Promise<HTMLImageElement> =>
  new Promise((res, rej) => {
    const img = new Image();
    [img.onload, img.onerror, img.src] = [() => res(img), () => rej(new Error(url)), url];
  });
const mk = (p: HTMLElement, cls: string): HTMLDivElement => {
  const el = document.createElement('div');
  el.className = cls;
  return p.appendChild(el);
};
const readyCases = (): readonly CaseId[] =>
  (['manor', 'express', 'masquerade', 'lighthouse'] as const).filter((id) => zonesFor(id).length >= 13);
const lensR = (): number => 0.11 / cam.zoom;
const reduced = (): boolean => flags.freeze || cfg?.getState().save.settings.motion === 'reduced';
const is2d = (): boolean => renderer?.kind === '2d';
function resize(): void {
  if (!cfg || !els) return;
  const dpr = Math.min(3, window.devicePixelRatio > 0 ? window.devicePixelRatio : 1);
  [cam.w, cam.h] = [
    els.c.clientWidth > 0 ? els.c.clientWidth : 1280,
    els.c.clientHeight > 0 ? els.c.clientHeight : 720,
  ];
  [els.c.width, els.c.height] = [Math.round(cam.w * dpr), Math.round(cam.h * dpr)];
}
function ensureCase(id: CaseId): void {
  if (loaded.id === id && loaded.imgs) return;
  loaded = { id, imgs: null };
  void Promise.all(['plate', 'uv', 'depth'].map((k) => loadImg(`./cases/${id}/${k}.webp`)))
    .then(([plate, uv, depth]) => {
      if (loaded.id !== id || !plate || !uv || !depth) return;
      loaded = { id, imgs: { plate, uv, depth } };
      renderer?.upload({ plate, uv, depth });
    })
    .catch(() => undefined);
}
function playKey(p: Run['play']): string {
  if (p.kind === 'coldOpen') return `c:${p.panel}`;
  if (p.kind === 'hunt') return `h:${p.hunt.light}:${p.hunt.found.length}:${p.hunt.lens.kind}`;
  if (p.kind === 'lab' || p.kind === 'labFailed')
    return `${p.kind}:${p.lab.got}:${p.lab.movesLeft}:${String(p.lab.armed)}`;
  return p.kind === 'accuse' ? `a:${String(p.focus)}` : `e:${p.mini.game}`;
}
function runHtml(s: AppState, run: Run, o: StageOpts, paused: string): readonly [string, string] {
  const [m, p] = [o.isMuted(), run.play];
  if (p.kind === 'coldOpen') return ['', S.renderColdOpen(run.caseId, p.panel)];
  if (p.kind === 'hunt') return [S.renderHuntHud(s, run, p.hunt, m), paused];
  if (p.kind === 'lab') return [S.renderLabHud(s, run, p.lab, m), paused];
  if (p.kind === 'labFailed') return [S.renderTopOnly(run, 'FORENSIC LAB', m), S.renderLabFailed(o.canRewarded())];
  if (p.kind === 'examine') return [S.renderTopOnly(run, 'FORENSIC EXAMINE', m), paused];
  return [S.renderTopOnly(run, 'DEDUCE & ACCUSE', m), paused !== '' ? paused : S.renderAccuse(run, p.focus)];
}
function syncRunOverlays(r: Run | null): void {
  syncBoard(r?.play.kind === 'lab' ? r.play.lab : null);
  if (r?.play.kind !== 'examine') {
    hideMini();
    return;
  }
  const beat = caseById(r.caseId).beats[r.beat];
  if (beat?.kind === 'examine') syncMini(r.play.mini, beat.test, beat.reveals.trait);
}
function nonRunUi(s: AppState, o: StageOpts): string {
  if (s.screen.kind === 'title') return S.renderTitle(s, o.day, readyCases(), o.isMuted());
  return s.screen.kind === 'result' ? S.renderResult(s.screen, o.canRewarded()) : '';
}
function renderDom(s: AppState): void {
  if (!cfg || !els) return;
  const r = s.screen.kind === 'run' ? s.screen.run : null;
  syncRunOverlays(r);
  const sk = r ? `${r.caseId}:${r.beat}:${playKey(r.play)}` : JSON.stringify(s.screen);
  const key = JSON.stringify([sk, s.overlay, s.save.charges, cfg.isMuted(), cfg.canRewarded()]);
  if (key === lastKey) return;
  lastKey = key;
  [els.hud.innerHTML, els.ui.innerHTML] = r
    ? runHtml(s, r, cfg, s.overlay === 'pause' ? S.renderPause(cfg.isMuted()) : '')
    : ['', nonRunUi(s, cfg)];
}
export function initStage(opts: StageOpts): void {
  cfg = opts;
  const q = new URLSearchParams(window.location.search);
  flags = { lock: false, freeze: q.get('freeze') === '1', qa: q.get('zones') === '1' };
  opts.root.innerHTML = '';
  const f = mk(opts.root, 'stage-frame');
  const c = f.appendChild(document.createElement('canvas'));
  c.className = 'scene-canvas';
  els = {
    c,
    pins: mk(f, 'pins-layer'),
    fx: mk(f, 'fx-layer'),
    bezel: mk(f, 'lens-bezel hidden'),
    hud: mk(opts.root, 'hud-layer'),
    ui: mk(opts.root, 'ui-layer'),
  };
  const mid = mk(opts.root, 'mid-layer');
  mountBoard(mid, (a) => opts.dispatch({ type: 'lab', a }));
  mountMini(mid, (a) => opts.dispatch({ type: 'mini', a }));
  cam = createCamera(1280, 720);
  renderer =
    q.get('gl') === '0'
      ? createPlate2d(c)
      : (createPlateGl(c, () => (renderer = createPlate2d(c))) ?? createPlate2d(c));
  resize();
  window.addEventListener('resize', resize);
  wireUi(opts.root, opts);
  wireInput({
    canvas: c,
    cam,
    getState: opts.getState,
    dispatch: opts.dispatch,
    onUnlock: opts.onUnlock,
    lensR,
    reduced,
  });
}
const flashGain = (h: HuntState | null): number => (h?.boost.kind === 'flash' && h.boost.left > 7.8 ? 0.55 : 0);
function drawPlate(caseId: CaseId, h: HuntState | null): void {
  if (!loaded.imgs || !renderer) return;
  const shift = renderer.kind === 'gl' ? parallaxShift(cam, reduced()) : { x: 0, y: 0 };
  renderer.draw({
    view: viewRect(cam),
    shift,
    lens: h ? h.lens : { kind: 'off' },
    lensR: lensR(),
    dark: h?.light === 'blacklight',
    time: elapsed,
    flash: flashGain(h),
    lights: caseById(caseId).lights,
  });
}
function drawOverlay(caseId: CaseId, h: HuntState | null): void {
  if (!els) return;
  if (!h) {
    [els.bezel.className, els.pins.innerHTML] = ['lens-bezel hidden', ''];
    return;
  }
  const clk = els.hud.querySelector('.clock');
  if (clk) clk.textContent = `${S.fmtClock(h.clock)} / ${S.fmtClock(caseById(caseId).par)}`;
  syncBezel(els.bezel, cam, h, lensR());
  syncPins(els.pins, { cam, zones: zonesFor(caseId), h, reduced: reduced() || is2d(), qaZones: flags.qa });
}
export function tickStage(dt: number, s: AppState): void {
  renderDom(s);
  elapsed += dt;
  if (!flags.lock) {
    cam.tiltX += (cam.tx - cam.tiltX) * Math.min(1, dt * 7);
    cam.tiltY += (cam.ty - cam.tiltY) * Math.min(1, dt * 7);
  }
  const caseId: CaseId = s.screen.kind === 'run' ? s.screen.run.caseId : 'manor';
  ensureCase(caseId);
  const run = s.screen.kind === 'run' ? s.screen.run : null;
  const h = run?.play.kind === 'hunt' ? run.play.hunt : null;
  drawPlate(caseId, h);
  drawOverlay(caseId, h);
  if (run?.play.kind === 'lab') drawBoard(dt);
}
export function onStageFound(caseId: CaseId, zoneId: string): void {
  const z = zonesFor(caseId).find((x) => x.id === zoneId);
  if (!z || !els) return;
  const p = zoneScreenPos(cam, z, reduced() || is2d());
  spawnRing(els.fx, p, 'find');
  spawnPolaroid(els.fx, p, caseId, z);
}
export const rendererKind = (): 'gl' | '2d' => renderer?.kind ?? '2d';
export const zoneScreen = (caseId: CaseId, zoneId: string): Vec2 | null => {
  const z = zonesFor(caseId).find((x) => x.id === zoneId);
  if (!z || !els) return null;
  const [p, r] = [zoneScreenPos(cam, z, reduced() || is2d()), els.c.getBoundingClientRect()];
  return { x: p.x + r.left, y: p.y + r.top };
};
export const setStageTilt = (x: number, y: number): void => {
  flags = { ...flags, lock: true };
  [cam.tiltX, cam.tiltY] = [x, y];
};
export const prefetchCases = (): void => {
  for (const id of readyCases()) if (id !== 'manor') void loadImg(`./cases/${id}/open-1.webp`).catch(() => undefined);
};
