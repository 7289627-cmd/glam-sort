import { ASPECT } from '../core/hunt';
import type { Action, AppState, HuntState, Vec2 } from '../core/types';

export type Camera = {
  cx: number;
  cy: number;
  zoom: number;
  tiltX: number;
  tiltY: number;
  tx: number;
  ty: number;
  w: number;
  h: number;
};
export type ViewRect = Readonly<{ x0: number; y0: number; w: number; h: number }>;
export type InputCtx = Readonly<{
  canvas: HTMLCanvasElement;
  cam: Camera;
  getState: () => AppState;
  dispatch: (a: Action) => void;
  onUnlock: () => void;
  lensR: () => number;
  reduced: () => boolean;
}>;
type Down = { id: number; x: number; y: number; lx: number; ly: number; moved: boolean };
let [down, pinch]: [Down | null, number] = [null, 0];
const pts = new Map<number, Vec2>();
export const createCamera = (w: number, h: number): Camera => ({
  cx: 0.5,
  cy: 0.5,
  zoom: 1,
  tiltX: 0,
  tiltY: 0,
  tx: 0,
  ty: 0,
  w,
  h,
});
export function viewRect(c: Camera): ViewRect {
  const vp = c.w / Math.max(1, c.h);
  const [w, h] = [
    Math.min(1, (vp >= ASPECT ? 1 : vp / ASPECT) / c.zoom),
    Math.min(1, (vp >= ASPECT ? ASPECT / vp : 1) / c.zoom),
  ];
  return { x0: Math.max(0, Math.min(1 - w, c.cx - w / 2)), y0: Math.max(0, Math.min(1 - h, c.cy - h / 2)), w, h };
}
function clampCam(c: Camera): void {
  c.zoom = Math.max(1, Math.min(3, c.zoom));
  const r = viewRect(c);
  [c.cx, c.cy] = [r.x0 + r.w / 2, r.y0 + r.h / 2];
}
function zoomAt(c: Camera, sx: number, sy: number, factor: number): void {
  const before = toPlate(c, sx, sy);
  c.zoom *= factor;
  clampCam(c);
  const after = toPlate(c, sx, sy);
  [c.cx, c.cy] = [c.cx + before.x - after.x, c.cy + before.y - after.y];
  clampCam(c);
}
export const toPlate = (c: Camera, sx: number, sy: number): Vec2 => {
  const r = viewRect(c);
  return { x: r.x0 + (sx / Math.max(1, c.w)) * r.w, y: r.y0 + (sy / Math.max(1, c.h)) * r.h };
};
export const toScreen = (c: Camera, uv: Vec2): Vec2 => {
  const r = viewRect(c);
  return { x: ((uv.x - r.x0) / r.w) * c.w, y: ((uv.y - r.y0) / r.h) * c.h };
};
export const parallaxShift = (c: Camera, reduced: boolean): Vec2 =>
  reduced
    ? { x: 0, y: 0 }
    : { x: c.tiltX * (c.w < 700 ? 0.005 : 0.0075), y: c.tiltY * (c.w < 700 ? 0.005 : 0.0075) * ASPECT };
const activeHunt = (s: AppState): HuntState | null =>
  s.overlay === 'none' && s.screen.kind === 'run' && s.screen.run.play.kind === 'hunt' ? s.screen.run.play.hunt : null;
function handlePinch(c: Camera): void {
  const [a, b] = [...pts.values()];
  if (!a || !b) return;
  const dist = Math.hypot(a.x - b.x, a.y - b.y);
  if (pinch > 10 && dist > 10) zoomAt(c, (a.x + b.x) / 2, (a.y + b.y) / 2, dist / pinch);
  pinch = dist;
  if (down) down.moved = true;
}
function panBy(c: Camera, dx: number, dy: number): void {
  const vr = viewRect(c);
  if (vr.w >= 0.999 && vr.h >= 0.999) return;
  [c.cx, c.cy] = [c.cx - (dx / Math.max(1, c.w)) * vr.w, c.cy - (dy / Math.max(1, c.h)) * vr.h];
  clampCam(c);
}
function dragPan(c: Camera, e: PointerEvent, pt: Vec2, h: HuntState | null): void {
  if (down?.id !== e.pointerId) return;
  if (Math.hypot(pt.x - down.x, pt.y - down.y) > 10) down.moved = true;
  if (down.moved && (h?.lens.kind ?? 'off') === 'off') panBy(c, pt.x - down.lx, pt.y - down.ly);
  [down.lx, down.ly] = [pt.x, pt.y];
}
function onMove(ctx: InputCtx, e: PointerEvent): void {
  const r = ctx.canvas.getBoundingClientRect();
  const pt: Vec2 = { x: e.clientX - r.left, y: e.clientY - r.top };
  if (pts.has(e.pointerId)) pts.set(e.pointerId, pt);
  if (pts.size === 2) {
    handlePinch(ctx.cam);
    return;
  }
  [ctx.cam.tx, ctx.cam.ty] = [(pt.x / Math.max(1, r.width) - 0.5) * 2, (pt.y / Math.max(1, r.height) - 0.5) * 2];
  const h = activeHunt(ctx.getState());
  if (h && h.lens.kind !== 'off')
    ctx.dispatch({ type: 'hunt', a: { kind: 'lens', lens: { kind: h.lens.kind, at: toPlate(ctx.cam, pt.x, pt.y) } } });
  dragPan(ctx.cam, e, pt, h);
}
function releaseTap(id: number): boolean {
  pts.delete(id);
  if (pts.size < 2) pinch = 0;
  if (down?.id !== id) return false;
  const tap = !down.moved;
  down = null;
  return tap;
}
function onUp(ctx: InputCtx, e: PointerEvent): void {
  if (!releaseTap(e.pointerId) || !activeHunt(ctx.getState())) return;
  const r = ctx.canvas.getBoundingClientRect();
  const slop = ((ctx.cam.w < 720 ? 30 : 22) / Math.max(1, ctx.cam.w)) * viewRect(ctx.cam).w;
  const at = toPlate(ctx.cam, e.clientX - r.left, e.clientY - r.top);
  ctx.dispatch({
    type: 'hunt',
    a: { kind: 'tap', tap: { at, shift: parallaxShift(ctx.cam, ctx.reduced()), slop, lensR: ctx.lensR() } },
  });
}
export function wireInput(ctx: InputCtx): void {
  ctx.canvas.addEventListener('pointerdown', (e) => {
    ctx.onUnlock();
    const r = ctx.canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    pts.set(e.pointerId, { x, y });
    if (pts.size === 1) down = { id: e.pointerId, x, y, lx: x, ly: y, moved: false };
    ctx.canvas.setPointerCapture(e.pointerId);
  });
  ctx.canvas.addEventListener('pointermove', (e) => onMove(ctx, e));
  ctx.canvas.addEventListener('pointerup', (e) => onUp(ctx, e));
  ctx.canvas.addEventListener('pointercancel', (e) => onUp(ctx, e));
  ctx.canvas.addEventListener(
    'wheel',
    (e) => {
      if (!activeHunt(ctx.getState())) return;
      e.preventDefault();
      const r = ctx.canvas.getBoundingClientRect();
      zoomAt(ctx.cam, e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.15 : 0.87);
    },
    { passive: false },
  );
  window.addEventListener('keydown', (e) => {
    const s = ctx.getState();
    if ((e.key === 'p' || e.key === 'P') && s.screen.kind === 'run')
      ctx.dispatch({ type: 'nav', a: { kind: 'pause', on: s.overlay !== 'pause' } });
  });
}
