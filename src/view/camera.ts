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
let down: { x: number; y: number; lx: number; ly: number; moved: boolean } | null = null;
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
function onMove(ctx: InputCtx, e: PointerEvent): void {
  const r = ctx.canvas.getBoundingClientRect();
  const [x, y] = [e.clientX - r.left, e.clientY - r.top];
  [ctx.cam.tx, ctx.cam.ty] = [(x / Math.max(1, r.width) - 0.5) * 2, (y / Math.max(1, r.height) - 0.5) * 2];
  const h = activeHunt(ctx.getState());
  if (h && h.lens.kind !== 'off')
    ctx.dispatch({ type: 'hunt', a: { kind: 'lens', lens: { kind: h.lens.kind, at: toPlate(ctx.cam, x, y) } } });
  if (!down) return;
  if (Math.hypot(x - down.x, y - down.y) > 8) down.moved = true;
  if (down.moved && ctx.cam.zoom > 1.01) {
    const vr = viewRect(ctx.cam);
    [ctx.cam.cx, ctx.cam.cy] = [
      ctx.cam.cx - ((x - down.lx) / Math.max(1, ctx.cam.w)) * vr.w,
      ctx.cam.cy - ((y - down.ly) / Math.max(1, ctx.cam.h)) * vr.h,
    ];
    clampCam(ctx.cam);
  }
  [down.lx, down.ly] = [x, y];
}
function onWheel(ctx: InputCtx, e: WheelEvent): void {
  if (!activeHunt(ctx.getState())) return;
  e.preventDefault();
  const r = ctx.canvas.getBoundingClientRect();
  const [sx, sy] = [e.clientX - r.left, e.clientY - r.top];
  const before = toPlate(ctx.cam, sx, sy);
  ctx.cam.zoom *= e.deltaY < 0 ? 1.15 : 0.87;
  clampCam(ctx.cam);
  const after = toPlate(ctx.cam, sx, sy);
  [ctx.cam.cx, ctx.cam.cy] = [ctx.cam.cx + before.x - after.x, ctx.cam.cy + before.y - after.y];
  clampCam(ctx.cam);
}
export function wireInput(ctx: InputCtx): void {
  ctx.canvas.addEventListener('pointerdown', (e) => {
    ctx.onUnlock();
    const r = ctx.canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    down = { x, y, lx: x, ly: y, moved: false };
    ctx.canvas.setPointerCapture(e.pointerId);
  });
  ctx.canvas.addEventListener('pointermove', (e) => onMove(ctx, e));
  ctx.canvas.addEventListener('pointerup', (e) => {
    const tap = down !== null && !down.moved;
    down = null;
    if (!tap || !activeHunt(ctx.getState())) return;
    const r = ctx.canvas.getBoundingClientRect();
    const slop = (22 / Math.max(1, ctx.cam.w)) * viewRect(ctx.cam).w;
    ctx.dispatch({
      type: 'hunt',
      a: {
        kind: 'tap',
        tap: {
          at: toPlate(ctx.cam, e.clientX - r.left, e.clientY - r.top),
          shift: parallaxShift(ctx.cam, ctx.reduced()),
          slop,
          lensR: ctx.lensR(),
        },
      },
    });
  });
  ctx.canvas.addEventListener('wheel', (e) => onWheel(ctx, e), { passive: false });
  window.addEventListener('keydown', (e) => {
    const s = ctx.getState();
    if ((e.key === 'p' || e.key === 'P') && s.screen.kind === 'run')
      ctx.dispatch({ type: 'nav', a: { kind: 'pause', on: s.overlay !== 'pause' } });
  });
}
