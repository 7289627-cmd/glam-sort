import { FOCUS } from '../core/hunt';
import type { Action, AppState, CaseId, ClueZone, HuntState, SkillId, SuspectIx, Vec2 } from '../core/types';
import { type Camera, parallaxShift, toScreen, viewRect } from './camera';

export type UiHooks = Readonly<{
  day: string;
  getState: () => AppState;
  dispatch: (a: Action) => void;
  onUnlock: () => void;
  onMuteToggle: () => void;
  onRewardClick: (r: 'charges' | 'moves') => void;
}>;
export type PinCtx = Readonly<{
  cam: Camera;
  zones: readonly ClueZone[];
  h: HuntState;
  reduced: boolean;
  qaZones: boolean;
}>;
const [PW, PH] = [2560, 1440];
const SUS: Readonly<Record<string, SuspectIx>> = { '0': 0, '1': 1, '2': 2, '3': 3 };
const asCase = (v: string): CaseId => (v === 'express' || v === 'masquerade' || v === 'lighthouse' ? v : 'manor');
export const esc = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function byId<T extends HTMLElement>(id: string, kind: new () => T): T {
  const el = document.getElementById(id);
  if (el instanceof kind) return el;
  throw new Error(`Missing #${id}`);
}
function dispatchSkill(skill: SkillId, h: UiHooks): void {
  const s = h.getState();
  if (s.screen.kind !== 'run') return;
  const { play } = s.screen.run;
  if (play.kind === 'lab') {
    h.dispatch({ type: 'lab', a: { kind: 'arm', skill } });
    return;
  }
  if (play.kind !== 'hunt') return;
  if (skill === 'hound' || skill === 'flash') h.dispatch({ type: 'hunt', a: { kind: 'skill', skill } });
  else {
    const lens =
      play.hunt.lens.kind === skill ? ({ kind: 'off' } as const) : ({ kind: skill, at: { x: 0.5, y: 0.5 } } as const);
    h.dispatch({ type: 'hunt', a: { kind: 'lens', lens } });
  }
}
const UI_ACT: Readonly<Record<string, (arg: string, h: UiHooks) => void>> = {
  startCase: (a, h) => h.dispatch({ type: 'nav', a: { kind: 'start', caseId: asCase(a), day: null } }),
  startDaily: (a, h) => h.dispatch({ type: 'nav', a: { kind: 'start', caseId: asCase(a), day: h.day } }),
  coldNext: (_a, h) => h.dispatch({ type: 'nav', a: { kind: 'next', all: false } }),
  coldSkip: (_a, h) => h.dispatch({ type: 'nav', a: { kind: 'next', all: true } }),
  nextCase: (_a, h) => h.dispatch({ type: 'nav', a: { kind: 'next', all: false } }),
  toTitle: (_a, h) => h.dispatch({ type: 'nav', a: { kind: 'title' } }),
  pause: (_a, h) => h.dispatch({ type: 'nav', a: { kind: 'pause', on: true } }),
  resume: (_a, h) => h.dispatch({ type: 'nav', a: { kind: 'pause', on: false } }),
  mute: (_a, h) => h.onMuteToggle(),
  retryLab: (_a, h) => h.dispatch({ type: 'lab', a: { kind: 'retry' } }),
  focusAccuse: (a, h) => h.dispatch({ type: 'accuse', who: SUS[a] ?? 0, confirm: false }),
  confirmAccuse: (a, h) => h.dispatch({ type: 'accuse', who: SUS[a] ?? 0, confirm: true }),
  reward: (a, h) => h.onRewardClick(a === 'moves' ? 'moves' : 'charges'),
  skill: (a, h) => (a === 'loupe' || a === 'uv' || a === 'hound' || a === 'flash' ? dispatchSkill(a, h) : undefined),
};
export function wireUi(root: HTMLElement, hooks: UiHooks): void {
  root.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-act]') : null;
    if (!(btn instanceof HTMLElement)) return;
    const act = btn.dataset['act'];
    if (act === undefined || act === '') return;
    hooks.onUnlock();
    UI_ACT[act]?.(btn.dataset['arg'] ?? '', hooks);
  });
}
const QUIPS = ['TEA SPILLED!', 'SO SUS!', 'CAUGHT IN 4K!', 'ICONIC!', 'DRAMA!', 'BUSTED!'];
let quipIx = 0;
const popEl = (layer: HTMLElement, spec: readonly [string, string], pos: string, ms: number): void => {
  const el = document.createElement('div');
  [el.className, el.textContent, el.style.cssText] = [spec[0], spec[1], pos];
  layer.appendChild(el);
  window.setTimeout(() => el.remove(), ms);
};
export function spawnRing(layer: HTMLElement, pt: Vec2, kind: 'find' | 'miss'): void {
  const pos = `left:${pt.x.toFixed(1)}px;top:${pt.y.toFixed(1)}px`;
  popEl(layer, [kind === 'find' ? 'fx-ring' : 'fx-miss', ''], pos, 580);
  if (kind === 'find') popEl(layer, ['quip-pop', QUIPS[quipIx++ % QUIPS.length] ?? 'SO SUS!'], pos, 900);
}
export function polaroidStyle(caseId: CaseId, z: ClueZone, boxPx: number): string {
  const [cx, cy, rx, ry] = z.hit;
  const side = Math.max(rx * PW, ry * PH) * 3.2;
  const k = boxPx / Math.max(80, side);
  const [x0, y0] = [
    Math.max(0, Math.min(PW - side, cx * PW - side / 2)),
    Math.max(0, Math.min(PH - side, cy * PH - side / 2)),
  ];
  return `background-image:url('./cases/${caseId}/${z.need === 'uv' ? 'uv' : 'plate'}.webp');background-size:${(PW * k).toFixed(1)}px ${(PH * k).toFixed(1)}px;background-position:${(-x0 * k).toFixed(1)}px ${(-y0 * k).toFixed(1)}px`;
}
export function spawnPolaroid(layer: HTMLElement, pt: Vec2, caseId: CaseId, z: ClueZone): void {
  const card = document.createElement('div');
  [card.className, card.style.cssText] = ['polaroid', `left:${pt.x.toFixed(1)}px;top:${pt.y.toFixed(1)}px`];
  card.innerHTML = `<div class="pol-img" style="${polaroidStyle(caseId, z, 116)}"></div><div class="pol-lbl">${z.label}</div>`;
  layer.appendChild(card);
  const [end, lr] = [
    document.querySelector(`[data-slot="${z.id}"]`)?.getBoundingClientRect(),
    layer.getBoundingClientRect(),
  ];
  const [dx, dy] = [
    end ? end.left + end.width / 2 - lr.left - pt.x : 0,
    end ? end.top + end.height / 2 - lr.top - pt.y : 180,
  ];
  card.animate(
    [
      { transform: 'translate(-50%,-50%) scale(.3) rotate(-8deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', opacity: 1, offset: 0.3 },
      {
        transform: `translate(calc(-50% + ${dx.toFixed(0)}px),calc(-50% + ${dy.toFixed(0)}px)) scale(.28)`,
        opacity: 0.2,
      },
    ],
    { duration: 600, easing: 'cubic-bezier(.22,.9,.28,1)' },
  );
  window.setTimeout(() => card.remove(), 620);
}
export const zoneScreenPos = (cam: Camera, z: ClueZone, reduced: boolean): Vec2 => {
  const s = parallaxShift(cam, reduced);
  return toScreen(cam, { x: z.hit[0] + s.x * (z.z - FOCUS), y: z.hit[1] + s.y * (z.z - FOCUS) });
};
export function syncBezel(el: HTMLElement, cam: Camera, h: HuntState, lensR: number): void {
  if (h.lens.kind === 'off') return ((el.className = 'lens-bezel hidden'), undefined);
  const [p, d] = [toScreen(cam, h.lens.at), ((lensR / viewRect(cam).w) * cam.w * 2).toFixed(1)];
  [el.className, el.style.cssText] = [
    `lens-bezel ${h.lens.kind}`,
    `left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px;width:${d}px;height:${d}px`,
  ];
}
const isGuide = (z: ClueZone, h: HuntState): boolean =>
  h.light === 'day' && h.found.length === 0 && z.id === 'cocoa-cup';
function boostPin(z: ClueZone, pos: string, h: HuntState): string {
  if (isGuide(z, h)) return `<div class="guide-beacon" style="${pos}"><span>TAP ME!</span></div>`;
  if (h.boost.kind === 'hound' && h.boost.target === z.id) return `<div class="paw-ring" style="${pos}"></div>`;
  if (h.boost.kind !== 'flash' || h.found.includes(z.id)) return '';
  return h.targets.includes(z.id) ? `<div class="glint-ring" style="${pos}"></div>` : '';
}
export function syncPins(layer: HTMLElement, ctx: PinCtx): void {
  layer.innerHTML = ctx.zones
    .map((z) => {
      const p = zoneScreenPos(ctx.cam, z, ctx.reduced);
      const pos = `left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px`;
      const ex =
        z.kind === 'exhibit' && ctx.h.found.includes(z.id)
          ? `<div class="ex-tag" style="${pos}"><b>EXHIBIT ${z.exhibit}</b> · ${z.label}</div>`
          : '';
      return `${ex}${boostPin(z, pos, ctx.h)}${ctx.qaZones && ctx.h.targets.includes(z.id) ? `<div class="qa-dot" style="${pos}">${z.id}</div>` : ''}`;
    })
    .join('');
}
