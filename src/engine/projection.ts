export const WORLD_W = 3200;
export const WORLD_H = 1800;

export interface ViewState {
  cx: number;     // world center x
  cy: number;     // world center y
  zoom: number;   // CSS px per world px
  vw: number;     // viewport width in CSS px
  vh: number;     // viewport height in CSS px
  tx: number;     // parallax tilt x (-1..1), forced 0 in QA & capture
  ty: number;     // parallax tilt y (-1..1), forced 0 in QA & capture
  amp: number;    // CSS px shift per unit depth delta (desktop 10, mobile 7, c2d 0)
  focus: number;  // neutral depth (0.5)
  mirrorX?: boolean; // Daily Chaos Mirror Mix
}

export function toScreen(v: ViewState, wx: number, wy: number, d = 0.5): { x: number; y: number } {
  const dx = (wx - v.cx) * (v.mirrorX ? -1 : 1);
  return {
    x: v.vw * 0.5 + dx * v.zoom + v.tx * v.amp * (d - v.focus),
    y: v.vh * 0.5 + (wy - v.cy) * v.zoom + v.ty * v.amp * (d - v.focus),
  };
}

export function toWorld(v: ViewState, sx: number, sy: number, d = 0.5): { x: number; y: number } {
  const rawDx = (sx - v.vw * 0.5 - v.tx * v.amp * (d - v.focus)) / v.zoom;
  return {
    x: v.cx + (v.mirrorX ? -rawDx : rawDx),
    y: v.cy + (sy - v.vh * 0.5 - v.ty * v.amp * (d - v.focus)) / v.zoom,
  };
}

export function toScreenLayer(
  v: ViewState,
  wx: number,
  wy: number,
  parallax: number,
  px0 = WORLD_W * 0.5,
  py0 = WORLD_H * 0.5
): { x: number; y: number; scale: number } {
  const scale = v.zoom * (1 + (parallax - 1) * 0.35);
  const k = v.amp * (parallax - 1) * 2.2;
  const dx = (wx - px0 - (v.cx - px0) * parallax) * (v.mirrorX ? -1 : 1);
  return {
    x: v.vw * 0.5 + dx * scale + v.tx * k,
    y: v.vh * 0.5 + (wy - py0 - (v.cy - py0) * parallax) * scale + v.ty * k,
    scale,
  };
}

export interface SpriteScreenTransform {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot: number;
  flipX: boolean;
}

/** Single shared sprite screen transform used by BOTH renderer and hit-tester. */
export function computeSpriteScreenTransform(
  v: ViewState,
  wx: number,
  wy: number,
  worldW: number,
  worldH: number,
  depth: number,
  rot = 0,
  flipX = false,
  scaleMul = 1
): SpriteScreenTransform {
  const p = toScreen(v, wx, wy, depth);
  return {
    cx: p.x,
    cy: p.y,
    w: worldW * v.zoom * scaleMul,
    h: worldH * v.zoom * scaleMul,
    rot: v.mirrorX ? -rot : rot,
    flipX: v.mirrorX ? !flipX : flipX,
  };
}

/** Inverse-transforms a screen coordinate into normalized sprite local UV [0..1, 0..1]. */
export function screenToSpriteUV(
  sx: number,
  sy: number,
  tr: SpriteScreenTransform
): { u: number; v: number } | null {
  if (tr.w <= 0 || tr.h <= 0) return null;
  const dx = sx - tr.cx;
  const dy = sy - tr.cy;
  const c = Math.cos(-tr.rot);
  const s = Math.sin(-tr.rot);
  const rx = dx * c - dy * s;
  const ry = dx * s + dy * c;
  let u = rx / tr.w + 0.5;
  const v = ry / tr.h + 0.5;
  if (tr.flipX) u = 1 - u;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  return { u, v };
}
